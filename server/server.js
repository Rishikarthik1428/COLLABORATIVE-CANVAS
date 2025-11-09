// server/server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const { RoomManager } = require('./rooms');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const PORT = process.env.PORT || 3000;
const rooms = new RoomManager();
const usedRoomIds = new Set();

// Function to generate a unique room ID
function generateUniqueRoomId() {
  let roomId;
  do {
    // Generate a 6-character alphanumeric room ID
    roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
  } while (usedRoomIds.has(roomId));
  usedRoomIds.add(roomId);
  return roomId;
}

app.use(express.static(path.join(__dirname, '..', 'client')));

io.on('connection', (socket) => {
  console.log('🔌 New client connected:', socket.id);
  let currentRoom = null;

  // Send initial connection confirmation only
  socket.emit('connect_confirmed');

  // Handle room creation
  socket.on('create-room', ({ userName }) => {
    try {
      console.log('🏠 Creating room for:', userName);

      // If user is already in a room, leave it first
      if (currentRoom) {
        console.log(`👋 User ${userName} leaving room ${currentRoom} to create new room`);
        socket.leave(currentRoom);
        if (rooms.removeUser(currentRoom, socket.id)) {
          // If room was deleted (last user left)
          usedRoomIds.delete(currentRoom);
        }
      }

      const roomId = generateUniqueRoomId();
      currentRoom = roomId;
      socket.join(roomId);
      const userData = rooms.addUser(roomId, socket.id, userName);
      console.log(`✨ Room ${roomId} created for user ${userName}`);
      
      // First send room creation confirmation
      socket.emit('room-created', { 
        roomId,
        userName,
        ...userData
      });

      // Then send full initialization data (always include roomId)
      socket.emit('init', { 
        roomId,
        id: socket.id,
        userName,
        ...userData,
        users: rooms.getUsers(roomId)
      });

      // Finally send canvas state
      socket.emit('update-canvas', rooms.getAllStrokes(roomId));

      console.log(`✅ Room ${roomId} setup completed for ${userName}`);
    } catch (error) {
      console.error('❌ Error creating room:', error);
      socket.emit('room-error', 'Failed to create room. Please try again.');
    }
  });

  // Handle room joining
  socket.on('join-room', ({ roomId, userName }) => {
    console.log(`🔍 Attempting to join room ${roomId} for user ${userName}`);
    if (!usedRoomIds.has(roomId)) {
      console.log(`❌ Room ${roomId} not found`);
      socket.emit('room-error', 'Room not found');
      return;
    }
    console.log(`✅ Room ${roomId} found, joining...`);
    currentRoom = roomId;
    socket.join(roomId);
    const userData = rooms.addUser(roomId, socket.id, userName);

    // send init info and authoritative canvas
    socket.emit('init', { roomId, id: socket.id, ...userData, users: rooms.getUsers(roomId) });
    socket.emit('update-canvas', rooms.getAllStrokes(roomId));

    // inform others
    socket.to(roomId).emit('user-joined', { id: socket.id, ...userData });
  });

  socket.on('draw', (data) => {
    if (!currentRoom || !data || !data.path) return;
    // store path (server-level)
    rooms.addStroke(currentRoom, data.path);
    // broadcast to others in the same room
    socket.to(currentRoom).emit('draw', { id: socket.id, path: data.path });
  });

  socket.on('cursor', (pos) => {
    if (!currentRoom) return;
    // attach sender id so clients can map colors/labels
    socket.to(currentRoom).emit('cursor', { 
      id: socket.id, 
      x: pos.x, 
      y: pos.y, 
      color: rooms.getUsers(currentRoom)[socket.id]?.color 
    });
  });

  socket.on('undo', () => {
    if (!currentRoom) return;
    const allStrokes = rooms.undo(currentRoom);
    io.to(currentRoom).emit('update-canvas', allStrokes);
  });

  socket.on('redo', () => {
    if (!currentRoom) return;
    const allStrokes = rooms.redo(currentRoom);
    io.to(currentRoom).emit('update-canvas', allStrokes);
  });

  socket.on('disconnect', () => {
    if (currentRoom) {
      console.log(`👋 User disconnected from room ${currentRoom}:`, socket.id);
      if (rooms.removeUser(currentRoom, socket.id)) {
        // If room was deleted (last user left)
        usedRoomIds.delete(currentRoom);
        console.log(`🧹 Room ${currentRoom} deleted - no users remaining`);
      }
      io.to(currentRoom).emit('user-left', socket.id);
    }
  });

  
});

server.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));
