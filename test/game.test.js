import assert from "node:assert/strict";
import test from "node:test";
import {
  canMove,
  continueGame,
  createGame,
  move,
  newGame,
  slideLine,
  undo,
} from "../js/game.js";

function state(board, extra = {}) {
  return {
    board: board.slice(),
    score: 0,
    phase: "play",
    undo: null,
    ...extra,
  };
}

function zeros() {
  return Array(16).fill(0);
}

test("[2,2,2,2] 合并成 [4,4,0,0]", () => {
  const slid = slideLine([2, 2, 2, 2]);
  assert.deepEqual(slid.line, [4, 4, 0, 0]);
  assert.equal(slid.gained, 8);
});

test("[2,2,4,0] 合并成 [4,4,0,0]", () => {
  const slid = slideLine([2, 2, 4, 0]);
  assert.deepEqual(slid.line, [4, 4, 0, 0]);
  assert.equal(slid.gained, 4);
});

test("[4,4,8,8] 合并成 [8,16,0,0]", () => {
  const slid = slideLine([4, 4, 8, 8]);
  assert.deepEqual(slid.line, [8, 16, 0, 0]);
  assert.equal(slid.gained, 24);
});

test("同一步里合成出的数字不再合并", () => {
  assert.deepEqual(slideLine([2, 2, 2, 0]).line, [4, 2, 0, 0]);
  assert.notDeepEqual(slideLine([2, 2, 2, 2]).line, [8, 0, 0, 0]);
  assert.equal(slideLine([2, 2, 2, 2]).gained, 8);
});

test("空格会先收拢再合并", () => {
  assert.deepEqual(slideLine([2, 0, 2, 4]).line, [4, 4, 0, 0]);
  assert.deepEqual(slideLine([0, 0, 2, 2]).line, [4, 0, 0, 0]);
});

test("无效移动不生成方块", () => {
  const board = [2, 4, 8, 16, ...zeros().slice(4)];
  let calls = 0;
  const rng = () => {
    calls += 1;
    return 0;
  };
  const result = move(state(board, { score: 7 }), "left", rng);
  assert.equal(calls, 0);
  assert.equal(result.moved, false);
  assert.equal(result.spawned, null);
  assert.equal(result.gained, 0);
  assert.deepEqual(result.state.board, board);
  assert.equal(result.state.score, 7);
  assert.equal(result.state.undo, null);

  const movable = zeros();
  movable[1] = 2;
  const played = move(state(movable), "left", rng);
  assert.equal(played.moved, true);
  assert.equal(calls, 2);
  assert.equal(played.spawned.value, 2);
});

test("有效移动会生成方块，并且不改传入的棋盘", () => {
  const board = zeros();
  board[1] = 2;
  const snapshot = board.slice();
  let calls = 0;
  const draws = [0, 0.9];
  const result = move(state(board), "left", () => draws[calls++]);
  assert.equal(calls, 2);
  assert.equal(result.moved, true);
  assert.equal(result.gained, 0);
  assert.deepEqual(result.spawned, { index: 1, value: 4 });
  assert.equal(result.state.board[0], 2);
  assert.equal(result.state.board[1], 4);
  assert.equal(result.state.score, 0);
  assert.deepEqual(board, snapshot);
});

test("小于 0.9 生成 2", () => {
  const board = zeros();
  board[1] = 2;
  let calls = 0;
  const result = move(state(board), "left", () => (calls++ === 0 ? 0 : 0.899));
  assert.equal(result.spawned.value, 2);
});

test("向右、向上、向下使用同一套合并", () => {
  const right = zeros();
  right[0] = 2;
  right[1] = 2;
  const rightResult = move(state(right), "right", () => 0);
  assert.equal(rightResult.state.board[3], 4);
  assert.equal(rightResult.gained, 4);

  const up = zeros();
  up[8] = 2;
  up[12] = 2;
  const upResult = move(state(up), "up", () => 0);
  assert.equal(upResult.state.board[0], 4);
  assert.equal(upResult.state.board[1], 2);
  assert.equal(upResult.gained, 4);

  const down = zeros();
  down[0] = 2;
  down[4] = 2;
  const downResult = move(state(down), "down", () => 0);
  assert.equal(downResult.state.board[12], 4);
  assert.equal(downResult.gained, 4);
});

test("新游戏生成两个方块", () => {
  const game = createGame(() => 0);
  assert.deepEqual(
    game.board.filter((value) => value !== 0),
    [2, 2],
  );
  assert.equal(game.score, 0);
  assert.equal(game.phase, "play");
  assert.equal(game.undo, null);
});

test("合成出 2048 时进入胜利，胜利时不能再移动", () => {
  const board = zeros();
  board[0] = 1024;
  board[1] = 1024;
  const result = move(state(board), "left", () => 0);
  assert.equal(result.state.board[0], 2048);
  assert.equal(result.state.phase, "win");
  assert.equal(result.gained, 2048);
  let calls = 0;
  const blocked = move(result.state, "left", () => {
    calls += 1;
    return 0;
  });
  assert.equal(calls, 0);
  assert.equal(blocked.moved, false);
  assert.equal(blocked.state.phase, "win");
});

test("胜利优先于结束，继续之后才结束", () => {
  const board = [
    1024, 1024, 8, 16,
    32, 64, 128, 256,
    512, 2, 4, 8,
    16, 32, 64, 128,
  ];
  const result = move(state(board), "left", () => 0);
  assert.equal(result.state.board[0], 2048);
  assert.equal(result.state.phase, "win");
  assert.equal(canMove(result.state.board), false);
  const continued = continueGame(result.state);
  assert.equal(continued.phase, "over");
  assert.equal(continueGame(state(zeros())).phase, "play");
});

test("继续之后再出现更大的数字不再次胜利", () => {
  const board = zeros();
  board[0] = 1024;
  board[1] = 1024;
  const won = move(state(board), "left", () => 0).state;
  const playing = continueGame(won);
  assert.equal(playing.phase, "continued");
  const again = playing.board.slice();
  again[2] = 1024;
  again[3] = 1024;
  const next = move({ ...playing, board: again }, "right", () => 0);
  assert.equal(next.state.board[3], 2048);
  assert.equal(next.state.phase, "continued");
});

test("没有空位且没有相邻相同数字时无法移动", () => {
  const board = [
    2, 4, 2, 4,
    4, 2, 4, 2,
    2, 4, 2, 4,
    4, 2, 4, 8,
  ];
  assert.equal(canMove(board), false);
  assert.equal(canMove([0, 2, 4, 8, ...zeros().slice(4)]), true);
});

test("走完最后一格且没有可合并的邻居时游戏结束", () => {
  const board = [
    2, 4, 2, 4,
    8, 16, 8, 16,
    32, 64, 32, 64,
    128, 256, 128, 0,
  ];
  const result = move(state(board, { score: 3 }), "right", () => 0);
  assert.equal(result.moved, true);
  assert.equal(result.state.phase, "over");
  assert.equal(result.state.score, 3);
  assert.equal(canMove(result.state.board), false);
  assert.equal(result.state.board[15], 128);
  assert.equal(result.state.board[12], 2);
});

test("撤销只回到上一步", () => {
  const board = zeros();
  board[1] = 2;
  const result = move(state(board, { score: 5 }), "left", () => 0);
  assert.equal(result.moved, true);
  assert.notDeepEqual(result.state.board, board);
  const restored = undo(result.state);
  assert.deepEqual(restored.board, board);
  assert.equal(restored.score, 5);
  assert.equal(restored.phase, "play");
  assert.equal(restored.undo, null);
  assert.deepEqual(undo(restored), restored);
});

test("新游戏把上一局放进撤销槽", () => {
  const previous = state([2, 0, 0, 0, ...zeros().slice(4)], { score: 9, phase: "continued" });
  const game = newGame(() => 0, previous);
  assert.equal(game.phase, "play");
  assert.equal(game.score, 0);
  assert.deepEqual(game.undo.board, previous.board);
  assert.equal(game.undo.score, 9);
  assert.equal(game.undo.phase, "continued");
  const restored = undo(game);
  assert.equal(restored.score, 9);
  assert.equal(restored.phase, "continued");
});
