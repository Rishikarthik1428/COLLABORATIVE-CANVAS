// server/drawing-state.js
class DrawingState {
  constructor() {
    // strokes: Array<path> where path = Array<segment>
    this.strokes = [];
    this.redoStack = [];
  }

  addStroke(path) {
    if (!Array.isArray(path) || path.length === 0) return;
    this.strokes.push(path);
    // clear redo stack after new stroke
    this.redoStack = [];
  }

  undo() {
    if (this.strokes.length === 0) return null;
    const path = this.strokes.pop();
    this.redoStack.push(path);
    return path;
  }

  redo() {
    if (this.redoStack.length === 0) return null;
    const path = this.redoStack.pop();
    this.strokes.push(path);
    return path;
  }

  getAll() {
    return this.strokes.slice();
  }

  clear() {
    this.strokes = [];
    this.redoStack = [];
  }
}

module.exports = { DrawingState };
