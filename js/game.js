const LINES = {
  left: [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [8, 9, 10, 11],
    [12, 13, 14, 15],
  ],
  right: [
    [3, 2, 1, 0],
    [7, 6, 5, 4],
    [11, 10, 9, 8],
    [15, 14, 13, 12],
  ],
  up: [
    [0, 4, 8, 12],
    [1, 5, 9, 13],
    [2, 6, 10, 14],
    [3, 7, 11, 15],
  ],
  down: [
    [12, 8, 4, 0],
    [13, 9, 5, 1],
    [14, 10, 6, 2],
    [15, 11, 7, 3],
  ],
};

export function slideLine(values) {
  const tiles = [];
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] !== 0) tiles.push({ value: values[i], index: i });
  }
  const merged = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const current = tiles[i];
    const next = tiles[i + 1];
    if (next && current.value === next.value) {
      merged.push({ value: current.value * 2, from: [current.index, next.index] });
      gained += current.value * 2;
      i += 1;
    } else {
      merged.push({ value: current.value, from: [current.index] });
    }
  }
  while (merged.length < values.length) merged.push({ value: 0, from: [] });
  return {
    line: merged.map((cell) => cell.value),
    gained,
    from: merged.map((cell) => cell.from),
  };
}

export function canMove(board) {
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === 0) return true;
    const column = i % 4;
    if (column < 3 && board[i] === board[i + 1]) return true;
    if (i < 12 && board[i] === board[i + 4]) return true;
  }
  return false;
}

function spawnInto(board, rng) {
  const empties = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === 0) empties.push(i);
  }
  if (empties.length === 0) return null;
  const index = empties[Math.floor(rng() * empties.length)];
  const value = rng() < 0.9 ? 2 : 4;
  board[index] = value;
  return { index, value };
}

function phaseAfter(previous, board) {
  if (previous === "play" && board.some((value) => value >= 2048)) return "win";
  if (!canMove(board)) return "over";
  if (previous === "continued") return "continued";
  return "play";
}

function slideBoard(board, direction) {
  const lines = LINES[direction];
  if (!lines) return null;
  const next = board.slice();
  const travels = [];
  let gained = 0;
  for (const indexes of lines) {
    const values = indexes.map((index) => board[index]);
    const slid = slideLine(values);
    gained += slid.gained;
    slid.line.forEach((value, position) => {
      next[indexes[position]] = value;
    });
    slid.from.forEach((sources, position) => {
      const to = indexes[position];
      for (const source of sources) {
        travels.push({ from: indexes[source], to, value: values[source] });
      }
    });
  }
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] !== next[i]) return { board: next, gained, travels, moved: true };
  }
  return null;
}

export function createGame(rng) {
  const board = Array(16).fill(0);
  spawnInto(board, rng);
  spawnInto(board, rng);
  return { board, score: 0, phase: "play", undo: null };
}

export function move(current, direction, rng) {
  if (current.phase === "win" || current.phase === "over") {
    return { state: current, moved: false, gained: 0, spawned: null, travels: [] };
  }
  const slid = slideBoard(current.board, direction);
  if (!slid) {
    return { state: current, moved: false, gained: 0, spawned: null, travels: [] };
  }
  const spawned = spawnInto(slid.board, rng);
  const next = {
    board: slid.board,
    score: current.score + slid.gained,
    phase: phaseAfter(current.phase, slid.board),
    undo: {
      board: current.board.slice(),
      score: current.score,
      phase: current.phase,
    },
  };
  return { state: next, moved: true, gained: slid.gained, spawned, travels: slid.travels };
}

export function continueGame(current) {
  if (current.phase !== "win") return current;
  return {
    board: current.board,
    score: current.score,
    phase: canMove(current.board) ? "continued" : "over",
    undo: current.undo,
  };
}

export function undo(current) {
  if (!current.undo) return current;
  return {
    board: current.undo.board.slice(),
    score: current.undo.score,
    phase: current.undo.phase,
    undo: null,
  };
}

export function newGame(rng, previous) {
  const game = createGame(rng);
  if (!previous) return game;
  game.undo = {
    board: previous.board.slice(),
    score: previous.score,
    phase: previous.phase,
  };
  return game;
}
