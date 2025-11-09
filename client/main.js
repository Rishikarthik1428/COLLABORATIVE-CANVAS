// client/main.js
import socket from './websocket.js';
import { setColor, setSize, toggleEraser, undo, redo } from './canvas.js';

// Room-related DOM elements
const roomModal = document.getElementById('roomModal');
const createRoomBtn = document.getElementById('createRoomBtn');
const joinRoomBtn = document.getElementById('joinRoomBtn');
const joinRoomForm = document.getElementById('joinRoomForm');
const roomIdInput = document.getElementById('roomIdInput');
const joinExistingRoom = document.getElementById('joinExistingRoom');
const roomInfo = document.getElementById('roomInfo');
const currentRoomId = document.getElementById('currentRoomId');
const userNameInput = document.getElementById('userNameInput');
const toolbarRoomId = document.getElementById('toolbarRoomId');
const copyRoomBtn = document.getElementById('copyRoomBtn');
let currentRoom = null;

const colorPicker = document.getElementById('colorPicker');
const brushSize = document.getElementById('brushSize');
const eraserBtn = document.getElementById('eraser');
const undoBtn = document.getElementById('undo');
const redoBtn = document.getElementById('redo');
const usersDiv = document.getElementById('users');

// Initially disable the create and join buttons until name is entered
createRoomBtn.disabled = true;
joinRoomBtn.disabled = true;

// Show modal by default and ensure it stays visible
roomModal.style.display = 'flex';

// Enable/disable buttons based on name input
userNameInput.addEventListener('input', () => {
  const userName = userNameInput.value.trim();
  createRoomBtn.disabled = !userName;
  joinRoomBtn.disabled = !userName;
});

// Room creation handler
createRoomBtn.addEventListener('click', () => {
  const userName = userNameInput.value.trim();
  if (!userName) {
    alert('Please enter your name');
    return;
  }
  
  try {
    // Disable buttons while processing
    createRoomBtn.disabled = true;
    joinRoomBtn.disabled = true;
    console.log('💫 Creating room as:', userName);
    
    // Check if socket is connected before creating room
    if (!socket.connected) {
      throw new Error('Not connected to server');
    }

    // Clear any previous room state
    currentRoom = null;
    toolbarRoomId.textContent = '';
    usersDiv.innerHTML = '';

    socket.emit('create-room', { userName });
    console.log('📤 Sent create-room request');
    
    // Show loading state
    createRoomBtn.textContent = 'Creating...';
  } catch (error) {
    console.error('❌ Room creation error:', error);
    alert(error.message + '. Please refresh the page.');
    createRoomBtn.disabled = false;
    joinRoomBtn.disabled = false;
  }
});

// Room joining form visibility toggle
joinRoomBtn.addEventListener('click', () => {
  const userName = userNameInput.value.trim();
  if (!userName) {
    alert('Please enter your name');
    return;
  }
  // Toggle join room form
  if (joinRoomForm.style.display === 'none') {
    joinRoomForm.style.display = 'block';
    roomInfo.style.display = 'none';
  } else {
    joinRoomForm.style.display = 'none';
  }
});

// Join room handler
joinExistingRoom.addEventListener('click', () => {
  const userName = userNameInput.value.trim();
  const roomId = roomIdInput.value.trim().toUpperCase();
  if (!userName) {
    alert('Please enter your name');
    return;
  }
  if (!roomId) {
    alert('Please enter a room ID');
    return;
  }
  // Disable button while processing
  joinExistingRoom.disabled = true;
  console.log('🚪 Joining room:', roomId, 'as:', userName);
  socket.emit('join-room', { roomId, userName });
});

colorPicker.addEventListener('input', (e) => setColor(e.target.value));
brushSize.addEventListener('input', (e) => setSize(e.target.value));
eraserBtn.addEventListener('click', toggleEraser);
undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);

// Handle room creation response
socket.on('room-created', (data) => {
  console.log('✅ Room created:', data);
  if (!data || !data.roomId) {
    console.error('❌ Invalid room data received');
    alert('Error creating room. Please try again.');
    createRoomBtn.disabled = false;
    joinRoomBtn.disabled = false;
    return;
  }

  const { roomId, userName } = data;
  currentRoom = roomId;
  
  // Update displayed room IDs
  currentRoomId.textContent = roomId;
  toolbarRoomId.textContent = roomId;
  
  // Show room info and hide join form
  roomInfo.style.display = 'block';
  joinRoomForm.style.display = 'none';
  
  // Keep the modal visible for a moment so user can see the room ID
  roomModal.style.display = 'flex'; // Ensure modal is visible
  
  // Create initial user element for room creator
  usersDiv.innerHTML = ''; // Clear any existing users
  const creatorEl = document.createElement('div');
  creatorEl.id = `user-${socket.id}`;
  creatorEl.textContent = userName;
  usersDiv.appendChild(creatorEl);
  
  console.log('🎨 Room created, waiting for init data...');
});

// Handle room errors
socket.on('room-error', (message) => {
  console.error('❌ Room error:', message);
  alert(message);
  // Re-enable buttons on error
  createRoomBtn.disabled = false;
  joinRoomBtn.disabled = false;
  joinExistingRoom.disabled = false;
});

// Initialize with users and room state
socket.on('init', (data) => {
  console.log('🔄 Initializing with data:', data);
  
  if (!data || !data.roomId) {
    console.error('❌ Invalid initialization data');
    roomModal.style.display = 'flex';
    return;
  }

  // Re-enable buttons and hide loading state
  createRoomBtn.textContent = 'Create New Room';
  createRoomBtn.disabled = false;
  joinRoomBtn.disabled = false;
  copyRoomBtn.disabled = false;
  
  // Update room info
  currentRoom = data.roomId;
  toolbarRoomId.textContent = currentRoom;
  
  // Update users list with colors
  usersDiv.innerHTML = ''; // Reset users list
  if (data.users) {
    for (const id in data.users) {
      const user = data.users[id];
      const el = document.createElement('div');
      el.id = `user-${id}`;
      el.textContent = user.name || id.slice(0,6);
      el.style.color = user.color;
      usersDiv.appendChild(el);
    }
  }

  // Hide modal after short delay to show room ID
  setTimeout(() => {
    roomModal.style.display = 'none';
  }, 2000);

  console.log('✨ Room initialization complete');
});

// when someone joins
socket.on('user-joined', (user) => {
  console.log('👋 User joined:', user);
  const el = document.createElement('div');
  el.id = `user-${user.id}`;
  el.textContent = user.name || user.id.slice(0,6);
  el.style.color = user.color;
  usersDiv.appendChild(el);
});

// when someone leaves
socket.on('user-left', (id) => {
  const el = document.getElementById(`user-${id}`);
  if (el) el.remove();
});

// Copy room ID functionality
copyRoomBtn.addEventListener('click', async () => {
  const roomId = currentRoom;
  if (!roomId) {
    alert('No room to copy ID from');
    return;
  }
  
  try {
    await navigator.clipboard.writeText(roomId);
    const originalText = copyRoomBtn.textContent;
    copyRoomBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyRoomBtn.textContent = originalText;
    }, 2000);
  } catch (err) {
    console.error('Failed to copy:', err);
    // Fallback if clipboard API fails
    prompt('Copy this room ID:', roomId);
  }
});
