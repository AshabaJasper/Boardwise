'use strict'
const { contextBridge, ipcRenderer } = require('electron')

// The renderer receives named operations only, never a generic IPC or filesystem API.
contextBridge.exposeInMainWorld('bw', {
  ownerKey: () => ipcRenderer.invoke('bw:ownerKey'),
  info: () => ipcRenderer.invoke('bw:info'),
  load: () => ipcRenderer.invoke('bw:load'),
  save: (data) => ipcRenderer.invoke('bw:save', data),
  reset: (data) => ipcRenderer.invoke('bw:reset', data),
  backup: (data) => ipcRenderer.invoke('bw:backup', data),
  restore: () => ipcRenderer.invoke('bw:restore'),
  copy: (text) => ipcRenderer.invoke('bw:copy', text),
  importText: (kind) => ipcRenderer.invoke('bw:importText', kind),
  exportText: (kind, text) => ipcRenderer.invoke('bw:exportText', kind, text),
  search: (request) => ipcRenderer.invoke('bw:search', request),
  cancel: (id) => ipcRenderer.invoke('bw:cancel', id),
  saveSnapshot: (data) => ipcRenderer.invoke('bw:saveSnapshot', data),
  latest: () => ipcRenderer.invoke('bw:latest'),
  deleteSnapshot: () => ipcRenderer.invoke('bw:deleteSnapshot'),
  reply: (text) => ipcRenderer.invoke('bw:reply', text),
  openCoach: () => ipcRenderer.invoke('bw:openCoach'),
  chooseCoach: () => ipcRenderer.invoke('bw:chooseCoach'),
})
