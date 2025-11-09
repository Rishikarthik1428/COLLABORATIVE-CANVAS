// server/rooms.js
const { DrawingState } = require('./drawing-state');

class RoomManager {
  constructor() {
    // Map<roomId, { users: Map<socketId, { color }>, drawingState: DrawingState }>
    this.rooms = new Map();
    // Keep track of which room each user is in
    this.userRooms = new Map(); // socketId -> roomId
  }

  _initRoom(roomId) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, {
        users: new Map(),
        drawingState: new DrawingState(),
      });
    }
  }

  addUser(roomId, userId, userName) {
    // Remove user from previous room if they were in one
    const previousRoomId = this.userRooms.get(userId);
    if (previousRoomId) {
      this.removeUser(previousRoomId, userId);
    }

    this._initRoom(roomId);
    const color = this._randomColor();
    this.rooms.get(roomId).users.set(userId, { color, name: userName });
    this.userRooms.set(userId, roomId);
    return { color, name: userName };
  }

  removeUser(roomId, userId) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.users.delete(userId);
      this.userRooms.delete(userId);
      
      // If room is empty, clean it up
      if (room.users.size === 0) {
        this.rooms.delete(roomId);
        return true; // Room was deleted
      }
    }
    return false; // Room still exists
  }

  getUserRoom(userId) {
    return this.userRooms.get(userId);
  }

  getUsers(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return {};
    const result = {};
    for (const [id, data] of room.users) result[id] = data;
    return result;
  }

  addStroke(roomId, path) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    room.drawingState.addStroke(path);
  }

  undo(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    room.drawingState.undo();
    return room.drawingState.getAll();
  }

  redo(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    room.drawingState.redo();
    return room.drawingState.getAll();
  }

  getAllStrokes(roomId) {
    return this.rooms.get(roomId)?.drawingState.getAll() || [];
  }

  _randomColor() {
    return `hsl(${Math.floor(Math.random() * 360)}, 80%, 40%)`;
  }
}

module.exports = { RoomManager };
