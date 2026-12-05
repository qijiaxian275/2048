import { continueGame, createGame, move, newGame, undo } from "./game.js";
import { mount, render } from "./ui.js";

const BEST_KEY = "2048-best";
const KEYS = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  a: "left",
  d: "right",
  w: "up",
  s: "down",
};

const boardEl = document.querySelector("#board");
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const undoBtn = document.querySelector("#undo");
const newBtn = document.querySelector("#new-game");
const statusEl = document.querySelector("#status");

mount(boardEl);

const keepBtn = document.querySelector("#keep");
const overlayUndoBtn = document.querySelector("#overlay-undo");
const overlayNewBtn = document.querySelector("#overlay-new");
const overlay = document.querySelector("#overlay");
const overlayTitle = document.querySelector("#overlay-title");
const overlayCopy = document.querySelector("#overlay-copy");

let state = startState();
const scripted = ["won", "over", "win"].includes(new URLSearchParams(location.search).get("demo"));
let best = Math.max(readBest(), state.score);
let locked = false;
let queued = null;
let playGen = 0;
let bestSaved = scripted ? true : storeBest(best);

function startState() {
  const demo = new URLSearchParams(location.search).get("demo");
  if (demo === "won") {
    const board = empty();
    board[0] = 2048;
    board[3] = 2;
    return { board, score: 2048, phase: "win", undo: null };
  }
  if (demo === "over") {
    return {
      board: [
        2, 4, 2, 4,
        4, 2, 4, 2,
        2, 4, 2, 4,
        4, 2, 4, 8,
      ],
      score: 1280,
      phase: "over",
      undo: null,
    };
  }
  if (demo === "win") {
    const board = empty();
    board[0] = 1024;
    board[1] = 1024;
    return { board, score: 18432, phase: "play", undo: null };
  }
  return createGame(Math.random);
}

function empty() {
  return Array(16).fill(0);
}

function readBest() {
  try {
    const value = Number(localStorage.getItem(BEST_KEY));
    if (!Number.isFinite(value) || value < 0) return 0;
    return Math.floor(value);
  } catch {
    return 0;
  }
}

function storeBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
    return true;
  } catch {
    return false;
  }
}

function playing() {
  return state.phase === "play" || state.phase === "continued";
}

function updateScores() {
  scoreEl.textContent = String(state.score);
  if (state.score > best) {
    best = state.score;
    if (!scripted) bestSaved = storeBest(best);
  }
  bestEl.textContent = String(best);
  bestEl.title = bestSaved ? "" : "最高分没能保存到这台浏览器";
}

function updateOverlay() {
  const win = state.phase === "win";
  const over = state.phase === "over";
  const wasHidden = overlay.hidden;
  overlay.hidden = !win && !over;
  keepBtn.hidden = !win;
  overlayUndoBtn.hidden = !over || !state.undo;
  if (win) {
    overlayTitle.textContent = "你赢了";
    overlayCopy.textContent = "可以继续合并，也可以开一局新的。";
    statusEl.textContent = "你赢了";
  } else if (over) {
    overlayTitle.textContent = "游戏结束";
    overlayCopy.textContent = "没有可移动的方块了。";
    statusEl.textContent = "游戏结束";
  } else {
    overlayTitle.textContent = "";
    overlayCopy.textContent = "";
    statusEl.textContent = "";
    if (overlay.contains(document.activeElement)) document.activeElement.blur();
  }
  undoBtn.disabled = !state.undo || locked;
  if (!overlay.hidden) {
    const focusTarget = win ? keepBtn : (state.undo ? overlayUndoBtn : overlayNewBtn);
    const active = document.activeElement;
    const focusInside = active && overlay.contains(active) && !active.hidden;
    if (wasHidden || !focusInside) focusTarget.focus();
  }
}

function draw(motion) {
  updateScores();
  updateOverlay();
  return render(boardEl, state.board, motion);
}

function restart() {
  playGen += 1;
  state = newGame(Math.random, state);
  queued = null;
  locked = false;
  draw({ entrance: true });
}

function applyUndo() {
  if (!state.undo || locked) return;
  playGen += 1;
  state = undo(state);
  queued = null;
  draw();
}

function play(direction) {
  if (!playing()) return;
  if (locked) {
    queued = direction;
    return;
  }
  const result = move(state, direction, Math.random);
  if (!result.moved) return;
  const ticket = ++playGen;
  locked = true;
  undoBtn.disabled = true;
  state = result.state;
  updateScores();
  render(boardEl, state.board, {
    travels: result.travels,
    spawned: result.spawned,
  }).then(() => {
    if (ticket !== playGen) return;
    locked = false;
    updateOverlay();
    const next = queued;
    queued = null;
    if (next && playing()) play(next);
  });
}

newBtn.addEventListener("click", restart);
overlayNewBtn.addEventListener("click", restart);
undoBtn.addEventListener("click", applyUndo);
overlayUndoBtn.addEventListener("click", applyUndo);
keepBtn.addEventListener("click", () => {
  state = continueGame(state);
  queued = null;
  draw();
});

window.addEventListener("keydown", (event) => {
  const direction = KEYS[event.key] || KEYS[event.key.toLowerCase()];
  if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  play(direction);
});

let touch = null;
boardEl.addEventListener("touchstart", (event) => {
  if (event.touches.length !== 1) {
    touch = null;
    return;
  }
  const point = event.touches[0];
  touch = { x: point.clientX, y: point.clientY };
}, { passive: true });

boardEl.addEventListener("touchend", (event) => {
  if (!touch || !event.changedTouches[0]) return;
  const point = event.changedTouches[0];
  const dx = point.clientX - touch.x;
  const dy = point.clientY - touch.y;
  touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  const direction = Math.abs(dx) > Math.abs(dy)
    ? (dx > 0 ? "right" : "left")
    : (dy > 0 ? "down" : "up");
  play(direction);
}, { passive: true });

boardEl.addEventListener("touchcancel", () => {
  touch = null;
});

let seenWidth = 0;
new ResizeObserver(() => {
  const width = boardEl.clientWidth;
  if (locked || width === seenWidth) return;
  seenWidth = width;
  render(boardEl, state.board);
}).observe(boardEl);

function startup(tries = 0) {
  if (boardEl.clientWidth === 0 && tries < 30) {
    requestAnimationFrame(() => startup(tries + 1));
    return;
  }
  seenWidth = boardEl.clientWidth;
  draw({ entrance: true });
}

startup();
