const MOVE_MS = 130;
let viewGen = 0;

export function mount(boardEl) {
  const grid = document.createElement("div");
  grid.className = "grid";
  for (let i = 0; i < 16; i += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    grid.appendChild(cell);
  }
  const tiles = document.createElement("div");
  tiles.className = "tiles";
  const overlay = document.createElement("div");
  overlay.id = "overlay";
  overlay.className = "overlay";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "overlay-title");
  overlay.innerHTML = `
    <div class="overlay-card">
      <p id="overlay-title" class="overlay-title"></p>
      <p id="overlay-copy" class="overlay-copy"></p>
      <div class="overlay-actions">
        <button type="button" id="keep" hidden>继续游戏</button>
        <button type="button" id="overlay-undo" class="secondary" hidden>撤销</button>
        <button type="button" id="overlay-new">再来一局</button>
      </div>
    </div>
  `;
  boardEl.append(grid, tiles, overlay);
}

function metrics(boardEl) {
  const gap = parseFloat(getComputedStyle(boardEl).getPropertyValue("--gap")) || 12;
  const cell = (boardEl.clientWidth - gap * 5) / 4;
  return { gap, cell };
}

function place(el, index, box) {
  const column = index % 4;
  const row = Math.floor(index / 4);
  el.style.width = `${box.cell}px`;
  el.style.height = `${box.cell}px`;
  el.style.transform = `translate(${box.gap + column * (box.cell + box.gap)}px, ${box.gap + row * (box.cell + box.gap)}px)`;
}

function faceClass(value) {
  const tone = value >= 4096 ? "tile-super" : `tile-${value}`;
  const digits = String(value).length;
  if (digits >= 5) return `${tone} xsmall`;
  if (digits === 4) return `${tone} tiny`;
  if (digits === 3) return `${tone} small`;
  return tone;
}

function tileElement(value, index, box) {
  const el = document.createElement("div");
  el.className = "tile";
  const inner = document.createElement("div");
  inner.className = `tile-inner ${faceClass(value)}`;
  inner.textContent = String(value);
  el.appendChild(inner);
  place(el, index, box);
  return el;
}

function mergedTargets(travels) {
  const counts = new Map();
  for (const travel of travels) {
    counts.set(travel.to, (counts.get(travel.to) || 0) + 1);
  }
  const merged = new Set();
  for (const [index, count] of counts) {
    if (count > 1) merged.add(index);
  }
  return merged;
}

function paint(boardEl, board, marks) {
  const layer = boardEl.querySelector(".tiles");
  const box = metrics(boardEl);
  const spawned = marks && marks.spawned;
  const merged = marks && marks.merged;
  const entrance = marks && marks.entrance;
  const tiles = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === 0) continue;
    const el = tileElement(board[i], i, box);
    const inner = el.firstChild;
    if (entrance || spawned === i) inner.classList.add("pop-new");
    if (merged && merged.has(i)) inner.classList.add("pop-merge");
    tiles.push(el);
  }
  layer.replaceChildren(...tiles);
}

export function render(boardEl, board, motion) {
  const gen = ++viewGen;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!motion || !motion.travels || reduce) {
    paint(boardEl, board, {
      entrance: motion && motion.entrance,
      spawned: motion && motion.spawned ? motion.spawned.index : null,
      merged: motion && motion.travels ? mergedTargets(motion.travels) : null,
    });
    return Promise.resolve();
  }

  const layer = boardEl.querySelector(".tiles");
  const box = metrics(boardEl);
  const nodes = motion.travels.map((travel) => {
    const el = tileElement(travel.value, travel.from, box);
    return { el, to: travel.to };
  });
  layer.replaceChildren(...nodes.map((node) => node.el));

  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (gen !== viewGen) {
          resolve();
          return;
        }
        for (const node of nodes) place(node.el, node.to, box);
        window.setTimeout(() => {
          if (gen === viewGen) {
            paint(boardEl, board, {
              spawned: motion.spawned ? motion.spawned.index : null,
              merged: mergedTargets(motion.travels),
            });
          }
          resolve();
        }, MOVE_MS);
      });
    });
  });
}
