import socket from './websocket.js';

const canvas = document.getElementById('canvas');
const overlay = document.getElementById('overlay');
const ctx = canvas.getContext('2d');
const octx = overlay.getContext('2d');

function resizeCanvases() {
  const w = window.innerWidth;
  const h = window.innerHeight;

  const img = ctx.getImageData(0, 0, canvas.width || w, canvas.height || h);

  canvas.width = w;
  canvas.height = h;
  overlay.width = w;
  overlay.height = h;

  try { ctx.putImageData(img, 0, 0); } catch (e) { }
}
resizeCanvases();
window.addEventListener('resize', resizeCanvases);

let drawing = false;
let brushColor = '#000000';
let brushSize = 3;
let erasing = false;

let lastX = 0, lastY = 0;
let currentPath = [];
let remoteStrokes = [];
const userCursors = new Map();
let lastCursorEmit = 0;
const CURSOR_EMIT_INTERVAL = 33;

// --- drawing helpers ---
function drawSegment(seg, context = ctx) {
  if (seg.eraser) {
    const radius = seg.size;
    context.save();
    context.globalCompositeOperation = 'destination-out';
    context.lineWidth = radius * 2;
    context.lineCap = 'round';
    context.strokeStyle = 'rgba(0,0,0,1)';
    context.beginPath();
    context.moveTo(seg.fromX, seg.fromY);
    context.lineTo(seg.toX, seg.toY);
    context.stroke();
    context.restore();
  } else {
    context.lineWidth = seg.size;
    context.lineCap = 'round';
    context.strokeStyle = seg.color;
    context.beginPath();
    context.moveTo(seg.fromX, seg.fromY);
    context.lineTo(seg.toX, seg.toY);
    context.stroke();
  }
}

function renderAllStrokes(strokes) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const path of strokes) {
    for (const seg of path) drawSegment(seg, ctx);
  }
}

function getPointer(e) {
  if (e.touches && e.touches.length) {
    return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
  return { x: e.clientX, y: e.clientY };
}

function startDraw(e) {
  e.preventDefault();
  const p = getPointer(e);
  drawing = true;
  currentPath = [];
  lastX = p.x;
  lastY = p.y;
}

function draw(e) {
  if (!drawing) {
    maybeEmitCursor(e);
    return;
  }
  const p = getPointer(e);
  const seg = {
    fromX: lastX,
    fromY: lastY,
    toX: p.x,
    toY: p.y,
    color: brushColor,
    size: brushSize,
    eraser: erasing,
  };
  
  drawSegment(seg, ctx);
  currentPath.push(seg);
  lastX = p.x; lastY = p.y;
  maybeEmitCursor(e);
}

function stopDraw(e) {
  if (!drawing) return;
  drawing = false;
  if (currentPath.length > 0) {
    socket.emit('draw', { path: currentPath });
    remoteStrokes.push(currentPath.slice());
    currentPath = [];
  }
}

function maybeEmitCursor(e) {
  const now = Date.now();
  if (now - lastCursorEmit < CURSOR_EMIT_INTERVAL) return;
  lastCursorEmit = now;
  const p = getPointer(e);
  socket.emit('cursor', { x: p.x, y: p.y });
}

socket.on('draw', (data) => {
  if (!data || !data.path) return;
  remoteStrokes.push(data.path);
  for (const seg of data.path) drawSegment(seg, ctx);
});

socket.on('update-canvas', (allStrokes) => {
  if (!Array.isArray(allStrokes)) return;
  remoteStrokes = allStrokes.slice();
  renderAllStrokes(remoteStrokes);
});

socket.on('cursor', (info) => {
  if (!info || !info.id) return;
  userCursors.set(info.id, {
    x: info.x,
    y: info.y,
    color: info.color || '#666',
    name: info.name || info.id.slice(0, 6),
    lastSeen: Date.now()
  });
});

socket.on('user-left', (id) => {
  userCursors.delete(id);
});

function renderCursors() {
  octx.clearRect(0, 0, overlay.width, overlay.height);

  const now = Date.now();
  for (const [id, c] of userCursors) {
    if (now - c.lastSeen > 5000) { userCursors.delete(id); continue; }

    octx.beginPath();
    octx.fillStyle = c.color || '#666';
    octx.arc(c.x, c.y, 6, 0, Math.PI * 2);
    octx.fill();

    octx.font = '12px system-ui, Arial';
    octx.fillStyle = '#222';
    octx.fillText(c.name || id.slice(0, 6), c.x + 10, c.y + 4);
  }

  requestAnimationFrame(renderCursors);
}
requestAnimationFrame(renderCursors);

export function setColor(color) {
  brushColor = color;
  erasing = false;
}

export function setSize(size) {
  brushSize = parseInt(size, 10) || 3;
}

export function toggleEraser() {
  erasing = !erasing;
}

export function undo() {
  socket.emit('undo');
}

export function redo() {
  socket.emit('redo');
}

canvas.addEventListener('mousedown', startDraw);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDraw);
canvas.addEventListener('mouseleave', stopDraw);

canvas.addEventListener('touchstart', startDraw, { passive: false });
canvas.addEventListener('touchmove', draw, { passive: false });
canvas.addEventListener('touchend', stopDraw);

overlay.style.pointerEvents = 'none';

function maybeEmitCursorWithName(e) {
  const now = Date.now();
  if (now - lastCursorEmit < CURSOR_EMIT_INTERVAL) return;
  lastCursorEmit = now;
  const p = getPointer(e);
  let myName = '';
  const input = document.getElementById('userNameInput');
  if (input) myName = input.value.trim();
  socket.emit('cursor', { x: p.x, y: p.y, name: myName });
}

maybeEmitCursor = maybeEmitCursorWithName;
