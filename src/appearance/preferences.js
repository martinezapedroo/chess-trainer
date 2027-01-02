import { StorageKey, notifyDataSaved, onDataLoaded, readObject, writeObject } from '../shared/storage.js';

/** Os nomes curtos são os que já estão salvos nos aparelhos e nas contas dos usuários. */
const defaults = { pal: 'salvia', set: 'staunty', sound: true, anim: true, soundType: 'classico' };

const saved = { ...defaults, ...readObject(StorageKey.APPEARANCE) };

export const appearance = {
  get paletteId() { return saved.pal; },
  get pieceSetId() { return saved.set; },
  get soundId() { return saved.soundType || defaults.soundType; },
  get isSoundOn() { return saved.sound !== false; },
  get isAnimationOn() { return saved.anim !== false; },

  choosePalette(id) { update({ pal: id }); },
  choosePieceSet(id) { update({ set: id }); },
  chooseSound(id) { update({ soundType: id, sound: true }); },
  setSoundOn(isOn) { update({ sound: isOn }); },
  setAnimationOn(isOn) { update({ anim: isOn }); },
};

function update(changes) {
  Object.assign(saved, changes);
  writeObject(StorageKey.APPEARANCE, saved);
  notifyDataSaved();
}

/** A conta ou outra aba trouxe uma aparência diferente da atual. */
export function onAppearanceLoaded(listener) {
  onDataLoaded(() => {
    const loaded = readObject(StorageKey.APPEARANCE);
    if (!loaded || JSON.stringify({ ...saved, ...loaded }) === JSON.stringify(saved)) return;
    Object.assign(saved, loaded);
    listener();
  });
}
