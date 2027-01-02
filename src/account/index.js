import { notifyDataLoaded, onDataSaved } from '../shared/storage.js';
import { AccountPanel } from './account-panel.js';
import { Account } from './account.js';
import { isSyncedKey } from './local-data.js';

/** Conta opcional: entra com o Google e mantém o progresso igual em todos os aparelhos. */
export function startAccount() {
  const account = new Account({
    changed: () => panel.render(),
    needsAttention: () => panel.open(),
  });
  const panel = new AccountPanel(account);
  syncWhenNeeded(account.synchronizer);
  if (account.wasConnected) account.reconnect();
}

function syncWhenNeeded(synchronizer) {
  onDataSaved(() => synchronizer.schedule());
  addEventListener('online', () => synchronizer.sync());
  addEventListener('storage', ({ key }) => {
    if (isSyncedKey(key)) notifyDataLoaded(); // outra aba mudou os dados
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      synchronizer.syncPending();
      return;
    }
    notifyDataLoaded();
    synchronizer.syncIfStale();
  });
}
