// Initialize Socket.io client connection
const socket = io('http://localhost:3000', {
  transports: ['websocket'], // force WebSocket transport for speed
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 500,
});

// Handle connection success
socket.on('connect', () => {
  console.log('✅ Connected to server');
  // Ensure modal is visible on fresh connection
  const roomModal = document.getElementById('roomModal');
  if (roomModal) {
    roomModal.style.display = 'flex';
  }
});

// Handle connection confirmation
socket.on('connect_confirmed', () => {
  console.log('🤝 Server confirmed connection');
});

// Handle connection errors gracefully
socket.on('connect_error', (err) => {
  console.error('❌ Connection error:', err.message);
  alert('Failed to connect to server. Please check your connection and refresh the page.');
});

socket.on('disconnect', (reason) => {
  console.warn('⚠️ Disconnected:', reason);
});

export default socket;
