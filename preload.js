// preload.js — exponerar säker brygga till main-processen
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hid', {
  listDevices: () => ipcRenderer.invoke('list-devices'),
  openDevice:  (vendorId, productId, path) => ipcRenderer.invoke('open-device', { vendorId, productId, path }),
  closeDevice: () => ipcRenderer.invoke('close-device'),
  onData:      (cb) => ipcRenderer.on('hid-data', (_, data) => cb(data)),
  onError:     (cb) => ipcRenderer.on('hid-error', (_, msg) => cb(msg))
});