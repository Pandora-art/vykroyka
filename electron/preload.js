'use strict';
// Мост между страницей и системой: window.vykroyka.
// Работает при contextIsolation: true и sandbox: true — поэтому здесь только contextBridge и ipcRenderer.
const { contextBridge, ipcRenderer } = require('electron');

const arg = (name) => {
  const prefix = `--${name}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : '';
};

/** Любые «байты» от страницы → Uint8Array (иначе null). */
function toBytes(b) {
  if (b instanceof Uint8Array) return b;
  if (ArrayBuffer.isView(b)) return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  if (b instanceof ArrayBuffer) return new Uint8Array(b);
  return null;
}

contextBridge.exposeInMainWorld('vykroyka', {
  /** Версия программы (из package.json). */
  version: arg('vykroyka-version') || '0.0.0',
  /** 'darwin' | 'win32' | 'linux' */
  platform: process.platform,

  /**
   * Системное окно «Сохранить как…» и запись файла.
   * @param {{name:string, bytes:Uint8Array, mime?:string}} file
   * @returns {Promise<{saved:boolean, path?:string, error?:string}>}
   */
  saveFile(file) {
    const f = file || {};
    const bytes = toBytes(f.bytes);
    if (!bytes) return Promise.resolve({ saved: false, error: 'Нет данных для сохранения' });
    return ipcRenderer.invoke('vykroyka:save-file', { name: String(f.name || ''), mime: String(f.mime || ''), bytes });
  },

  /** Показать сохранённый файл в Finder / Проводнике. */
  showInFolder(path) {
    return ipcRenderer.invoke('vykroyka:show-in-folder', String(path || ''));
  },

  /** Открыть сохранённый в этом сеансе файл (PDF и т. п.) программой по умолчанию. */
  openFile(path) {
    return ipcRenderer.invoke('vykroyka:open-file', String(path || ''));
  },
});
