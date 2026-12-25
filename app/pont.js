// Seul lien entre les fenêtres et le moteur (preload). Les fenêtres tournent dans le bac à sable de Chromium, sans accès à Node ni aux fichiers :
// même si un texte piégé (pseudo Steam, message du relais…) arrivait à s'exécuter dans une page, il ne pourrait rien faire sur le PC.
const { contextBridge, ipcRenderer, webFrame } = require("electron");
contextBridge.exposeInMainWorld("pont", {
  send: (canal, ...x) => ipcRenderer.send(canal, ...x),
  sendSync: (canal, ...x) => ipcRenderer.sendSync(canal, ...x),
  invoke: (canal, ...x) => ipcRenderer.invoke(canal, ...x),
  on: (canal, f) => { ipcRenderer.on(canal, (_, ...x) => f(null, ...x)); },
  zoom: (facteur) => webFrame.setZoomFactor(facteur),
});
