/* socket.js - Socket.io client (loaded via app.js) */
// Socket is initialized in app.js via initSocket()
// This file is a placeholder for future socket-specific logic

window.socketEvents = {
  onApiUpdate(callback) {
    if (window._socket) window._socket.on('api-update', callback);
  },
  onNotification(callback) {
    if (window._socket) window._socket.on('notification', callback);
  },
  emit(event, data) {
    if (window._socket) window._socket.emit(event, data);
  },
};
