import { parseObject } from '../shared/storage.js';
import config from './firebase-config.js';

/** Único arquivo que conhece o Firebase. O resto da conta só usa as funções daqui. */

const INDEX_DOCUMENT = 'indice';
const LANGUAGE = 'pt-BR';

export const isConfigured = Boolean(config);

/** As bibliotecas só são baixadas por quem usa a conta. */
export async function connectFirebase() {
  if (!config) throw new Error('sem configuração');
  const [appModule, authModule, storeModule] = await Promise.all([
    import('../../vendor/firebase/firebase-app.js'),
    import('../../vendor/firebase/firebase-auth.js'),
    import('../../vendor/firebase/firebase-firestore-lite.js'),
  ]);
  const { emulator, ...options } = config;
  const app = appModule.initializeApp(options);
  const auth = authModule.getAuth(app);
  const database = storeModule.getFirestore(app);
  auth.languageCode = LANGUAGE;
  if (emulator) connectEmulators({ authModule, storeModule, auth, database, emulator });
  await auth.authStateReady();
  return new FirebaseClient({ authModule, storeModule, auth, database, emulator });
}

function connectEmulators({ authModule, storeModule, auth, database, emulator }) {
  authModule.connectAuthEmulator(auth, `http://${emulator.host}:${emulator.auth}`, { disableWarnings: true });
  storeModule.connectFirestoreEmulator(database, emulator.host, emulator.db);
}

class FirebaseClient {
  #authModule;
  #storeModule;
  #auth;
  #database;
  #emulator;

  constructor({ authModule, storeModule, auth, database, emulator }) {
    this.#authModule = authModule;
    this.#storeModule = storeModule;
    this.#auth = auth;
    this.#database = database;
    this.#emulator = emulator;
  }

  // ---------- entrar e sair ----------

  onUserChange(listener) {
    this.#authModule.onAuthStateChanged(this.#auth, listener);
  }

  /** Precisa ser chamada no próprio clique: senão o navegador bloqueia a janela do Google. */
  signIn() {
    if (this.#emulator?.signIn) return this.#emulator.signIn({ A: this.#authModule, auth: this.#auth });
    return this.#authModule.signInWithPopup(this.#auth, new this.#authModule.GoogleAuthProvider());
  }

  signOut() {
    return this.#authModule.signOut(this.#auth);
  }

  /** Confirma que é mesmo a pessoa antes de uma ação sem volta. */
  async confirmIdentity(user) {
    if (this.#emulator) return;
    await this.#authModule.reauthenticateWithPopup(user, new this.#authModule.GoogleAuthProvider());
  }

  async deleteAccount(uid, parts) {
    const batch = this.#storeModule.writeBatch(this.#database);
    [INDEX_DOCUMENT, ...parts].forEach(name => batch.delete(this.#document(uid, name)));
    await batch.commit();
    await this.#authModule.deleteUser(this.#auth.currentUser);
  }

  // ---------- dados ----------

  /**
   * Lê e grava em uma só operação: se outro aparelho gravar no meio, tudo é refeito.
   * work recebe { readVersions(), readParts(nomes), writeParts(partes, versões) }.
   */
  runTransaction(uid, work) {
    return this.#storeModule.runTransaction(this.#database, transaction => work({
      /** null quando a conta ainda não tem dados. */
      readVersions: async () => {
        const index = await transaction.get(this.#document(uid, INDEX_DOCUMENT));
        return index.exists() ? { ...index.data().v } : null;
      },
      readParts: async names => {
        const documents = await Promise.all(names.map(name => transaction.get(this.#document(uid, name))));
        return Object.fromEntries(names.map((name, index) => [name, documents[index]])
          .filter(([, document]) => document.exists())
          .map(([name, document]) => [name, parseObject(document.data().v) || {}]));
      },
      writeParts: (parts, versions) => {
        Object.entries(parts).forEach(([name, value]) => transaction.set(this.#document(uid, name), { v: JSON.stringify(value) }));
        transaction.set(this.#document(uid, INDEX_DOCUMENT), { v: versions, at: this.#storeModule.serverTimestamp() });
      },
    }));
  }

  #document(uid, name) {
    return this.#storeModule.doc(this.#database, 'users', uid, 'dados', name);
  }
}
