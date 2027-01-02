import { byId, confirmWithSecondClick } from '../shared/dom.js';
import { escapeHtml } from '../shared/text.js';
import { downloadBackup, restoreBackup } from './backup-file.js';
import { SyncStatus } from './synchronizer.js';

const BUTTON_HTML = `<button class="btn look-btn acc-btn" id="accbtn" aria-expanded="false" aria-controls="accpop"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.8"/><path d="M4.8 20c.8-3.9 3.6-5.8 7.2-5.8s6.4 1.9 7.2 5.8"/></svg><span class="lbl">Conta</span><span class="acc-dot" hidden></span></button><div class="look-back" hidden></div><div class="look-pop acc-pop" id="accpop" role="dialog" aria-label="Conta" hidden></div>`;

const STATUS_TEXTS = {
  [SyncStatus.IDLE]: () => '',
  [SyncStatus.SAVING]: () => 'Salvando…',
  [SyncStatus.SAVED]: ({ savedAt }) => `Salvo na conta às ${formatTime(savedAt)}.`,
  [SyncStatus.OFFLINE]: () => 'Sem internet: seu progresso está guardado neste aparelho e vai para a conta quando a conexão voltar.',
  [SyncStatus.FAILED]: ({ errorText }) => errorText,
};

const formatTime = time => new Date(time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Botão e painel "Conta". Só mostra o estado e repassa os cliques para a conta. */
export class AccountPanel {
  #account;
  #wrapper;
  #button;
  #panel;
  #backdrop;
  #dot;

  constructor(account) {
    this.#account = account;
    this.#wrapper = document.createElement('div');
    this.#wrapper.className = 'acc-wrap';
    this.#wrapper.innerHTML = BUTTON_HTML;
    byId('header-actions').append(this.#wrapper);
    const find = selector => this.#wrapper.querySelector(selector);
    this.#button = find('#accbtn');
    this.#panel = find('#accpop');
    this.#backdrop = find('.look-back');
    this.#dot = find('.acc-dot');
    this.#enableOpening();
  }

  get #isOpen() { return !this.#panel.hidden; }

  #enableOpening() {
    this.#button.onclick = () => (this.#isOpen ? this.close() : this.open());
    this.#backdrop.onclick = () => this.close();
    document.addEventListener('click', ({ isTrusted, target }) => {
      if (this.#isOpen && isTrusted && target.isConnected && !this.#wrapper.contains(target)) this.close();
    }, true);
    document.addEventListener('keydown', ({ key }) => {
      if (this.#isOpen && key === 'Escape') this.#closeAndFocusButton();
    });
  }

  open() {
    this.#setVisible(true);
    this.render();
    if (this.#account.isConfigured && !this.#account.isReady) this.#loadSignIn();
  }

  close() {
    this.#setVisible(false);
    this.#account.note = '';
  }

  #closeAndFocusButton() {
    this.close();
    this.#button.focus();
  }

  #setVisible(isVisible) {
    this.#panel.hidden = !isVisible;
    this.#backdrop.hidden = !isVisible;
    this.#button.setAttribute('aria-expanded', isVisible);
  }

  async #loadSignIn() {
    try {
      await this.#account.connect();
    } catch (error) {
      console.warn('login', error);
      this.#account.note = 'Não consegui carregar o login. Confira a internet e abra este painel de novo.';
    }
    this.render();
  }

  // ---------- desenho ----------

  render() {
    const { user, hasOtherAccountData, synchronizer, note } = this.#account;
    this.#dot.hidden = !user;
    this.#dot.className = `acc-dot ${hasOtherAccountData ? SyncStatus.FAILED : synchronizer.status}`;
    this.#button.title = user ? 'Conta conectada' : 'Conta e cópia dos dados';
    if (!this.#isOpen) return;
    const isConnected = user && !hasOtherAccountData;
    this.#panel.innerHTML = `<div class="look-head"><b>Conta</b><button class="btn sm" id="acc-close">Fechar</button></div><h4>${this.#title(isConnected)}</h4>
      ${note ? `<p class="acc-err" role="status">${escapeHtml(note)}</p>` : ''}${this.#situationHtml()}
      ${BACKUP_HTML}
      ${isConnected ? '<div class="acc-sep"></div><button class="linkbtn" id="acc-del">Apagar minha conta e os dados salvos nela</button>' : ''}`;
    this.#bindActions();
  }

  #title(isConnected) {
    if (isConnected) return 'Conta conectada';
    return this.#account.isConfigured ? 'Salvar na conta' : 'Seu progresso';
  }

  #situationHtml() {
    const { isConfigured, user, hasOtherAccountData, hasUnsavedData } = this.#account;
    if (!isConfigured) return LOCAL_ONLY_HTML;
    if (!user) return signInHtml(this.#account);
    if (hasOtherAccountData) return otherAccountHtml(user);
    return hasUnsavedData ? UNSAVED_HTML : connectedHtml(user, this.#account.synchronizer);
  }

  #bindActions() {
    const account = this.#account;
    const actions = {
      'acc-close': () => this.#closeAndFocusButton(),
      'acc-in': () => account.signIn(),
      'acc-sync': () => account.synchronizer.sync(),
      'acc-out': button => {
        button.disabled = true;
        account.signOut();
      },
      'acc-cancel': button => {
        button.disabled = true;
        account.cancelSignIn();
      },
      'acc-stay': () => account.staySignedIn(),
      'acc-force': () => account.signOutAnyway(),
      'acc-join': () => account.joinLocalData(),
      'acc-only': () => account.useOnlyAccountData(),
      'acc-del': button => confirmWithSecondClick(button, 'Clique de novo para apagar a conta. O progresso deste aparelho continua aqui.', () => account.deleteAccount()),
      'acc-down': downloadBackup,
      'acc-up': () => byId('acc-file').click(),
    };
    Object.entries(actions).forEach(([id, action]) => {
      const button = byId(id);
      if (button) button.onclick = () => action(button);
    });
    byId('acc-file').onchange = ({ target }) => this.#restore(target.files[0]);
  }

  async #restore(file) {
    if (!file) return;
    try {
      await restoreBackup(file);
    } catch (error) {
      console.warn('restaurar cópia', error);
      this.#account.note = 'Este arquivo não é uma cópia feita por este site.';
      this.render();
      return;
    }
    this.#account.synchronizer.schedule();
    this.#account.note = '';
    this.render();
    byId('acc-up').textContent = 'Cópia restaurada';
  }
}

const LOCAL_ONLY_HTML = '<p>Seu progresso fica guardado só neste navegador. Baixe uma cópia antes de limpar os dados dele ou para levar a outro aparelho.</p>';

const BACKUP_HTML = `<div class="acc-sep"></div><h4>Cópia em arquivo</h4><p>Guarda tudo em um arquivo. Ao restaurar, o conteúdo é somado ao que já está aqui.</p><div class="row"><button class="btn soft" id="acc-down">Baixar cópia</button><button class="btn" id="acc-up">Restaurar cópia</button><input type="file" id="acc-file" accept="application/json,.json" hidden></div>`;

const UNSAVED_HTML = '<p class="acc-err" role="status">Não consegui salvar suas últimas mudanças na conta. Se sair agora, o que ainda não foi salvo será perdido.</p><div class="row"><button class="btn primary" id="acc-stay">Continuar conectado</button><button class="btn" id="acc-force">Sair mesmo assim</button></div>';

const signInHtml = ({ isReady, isSigningIn }) => `<p>Entre para guardar cursos, táticas, meio-jogo e partidas na sua conta. O progresso fica igual no computador e no celular, mesmo se você limpar o navegador.</p><div class="row"><button class="btn primary" id="acc-in" ${isReady && !isSigningIn ? '' : 'disabled'}>${isSigningIn ? 'Entrando…' : 'Entrar com Google'}</button></div><p class="small muted" style="margin:12px 0 0">O que você já fez aqui é somado ao que estiver na conta. O site recebe só seu nome, e-mail e foto do Google.</p>`;

const nameOf = ({ displayName, email }) => displayName || email || 'Sua conta';

const otherAccountHtml = user => `<p>Este aparelho tem progresso de outra conta. O que fazer ao entrar como <b>${escapeHtml(user.email || nameOf(user))}</b>?</p><div class="row"><button class="btn primary" id="acc-only">Usar só o da conta</button><button class="btn soft" id="acc-join">Juntar os dois</button><button class="btn" id="acc-cancel">Cancelar</button></div><p class="small muted" style="margin:12px 0 0">“Usar só o da conta” tira deste aparelho o progresso que está aqui. Se ele não foi salvo na outra conta, baixe uma cópia antes.</p>`;

function connectedHtml(user, synchronizer) {
  const name = nameOf(user);
  const { status } = synchronizer;
  const email = user.email && user.email !== name ? user.email : '';
  return `<div class="acc-who"><span aria-hidden="true">${escapeHtml(name[0].toUpperCase())}</span><div><b>${escapeHtml(name)}</b><br><span class="muted small">${escapeHtml(email)}</span></div></div><p role="status" class="${status === SyncStatus.FAILED ? 'acc-err' : ''}">${escapeHtml(STATUS_TEXTS[status](synchronizer))}</p><div class="row"><button class="btn soft" id="acc-sync" ${status === SyncStatus.SAVING ? 'disabled' : ''}>Salvar agora</button><button class="btn" id="acc-out">Sair</button></div><p class="small muted" style="margin:12px 0 0">Ao sair, seu progresso, suas preferências e a partida aberta são tirados deste aparelho. O progresso e as preferências continuam na sua conta.</p>`;
}
