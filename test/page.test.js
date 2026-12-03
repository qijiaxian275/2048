import assert from "node:assert/strict";
import test from "node:test";

let caseId = 0;

class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.style = {};
    this.hidden = false;
    this.disabled = false;
    this.className = "";
    this.id = "";
    this.textContent = "";
    this.title = "";
    this.clientWidth = 480;
    this.listeners = {};
    this.attributes = {};
    this.classList = { add() {}, remove() {} };
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  append(...nodes) {
    this.children.push(...nodes);
  }

  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }

  get firstChild() {
    return this.children[0] || null;
  }

  replaceChildren(...nodes) {
    this.children = nodes;
  }

  contains(node) {
    if (node === this) return true;
    return this.children.some((child) => (child.contains ? child.contains(node) : child === node));
  }

  querySelector(sel) {
    return query(this, sel);
  }

  focus() {
    document.activeElement = this;
  }

  blur() {
    if (document.activeElement === this) document.activeElement = document.body;
  }

  set innerHTML(value) {
    this.children = [];
    const re = /<([a-z0-9]+)([^>]*)>/g;
    let match = re.exec(value);
    while (match) {
      const el = new El(match[1]);
      const id = /id="([^"]+)"/.exec(match[2]);
      if (id) el.id = id[1];
      const cls = /class="([^"]+)"/.exec(match[2]);
      if (cls) el.className = cls[1];
      if (/(?:^|\s)hidden(?:\s|$)/.test(match[2])) el.hidden = true;
      this.children.push(el);
      match = re.exec(value);
    }
  }
}

function query(el, sel) {
  if (!el) return null;
  const id = sel.startsWith("#") ? sel.slice(1) : null;
  const cls = sel.startsWith(".") ? sel.slice(1) : null;
  const self = id ? el.id === id : cls ? el.className.split(/\s+/).includes(cls) : el.tagName === sel.toUpperCase();
  if (self && (id || cls || el.tagName === sel.toUpperCase())) return el;
  for (const child of el.children || []) {
    const found = query(child, sel);
    if (found) return found;
  }
  return null;
}

function dispatch(target, type, event) {
  for (const fn of target.listeners[type] || []) fn(event);
}

async function loadPage(search, stored) {
  const listeners = {};
  const store = new Map();
  if (stored !== undefined) store.set("2048-best", stored);
  globalThis.location = { search };
  globalThis.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "12px" });
  globalThis.requestAnimationFrame = (fn) => {
    queueMicrotask(() => fn(0));
    return 1;
  };
  globalThis.ResizeObserver = class {
    observe() {}
  };
  globalThis.addEventListener = (type, fn) => {
    (listeners[type] ||= []).push(fn);
  };
  globalThis.window = globalThis;
  const body = new El("body");
  for (const [tag, id] of [
    ["div", "board"],
    ["strong", "score"],
    ["strong", "best"],
    ["button", "undo"],
    ["button", "new-game"],
    ["p", "status"],
  ]) {
    const el = new El(tag);
    el.id = id;
    body.appendChild(el);
  }
  globalThis.document = {
    body,
    activeElement: body,
    createElement(tag) {
      return new El(tag);
    },
    querySelector(sel) {
      return query(body, sel);
    },
  };
  caseId += 1;
  await import(`../js/main.js?case=${caseId}`);
  return {
    store,
    listeners,
    board: document.querySelector("#board"),
    score: () => document.querySelector("#score").textContent,
    best: () => document.querySelector("#best").textContent,
    status: () => document.querySelector("#status").textContent,
    stored: () => store.get("2048-best") ?? null,
  };
}

function keydown(listeners, key, extra = {}) {
  const event = { key, preventDefault() {}, ...extra };
  for (const fn of listeners.keydown || []) fn(event);
}

function touch(board, type, touches, changedTouches) {
  dispatch(board, type, { touches, changedTouches });
}

test("演示开局不把脚本分数写进最高分", async () => {
  const page = await loadPage("?demo=win", "100");
  assert.equal(page.stored(), "100");
  assert.equal(page.score(), "18432");
  assert.equal(page.best(), "18432");
  keydown(page.listeners, "ArrowLeft");
  assert.equal(page.score(), "20480");
  assert.equal(page.stored(), "100");
});

test("胜利或新局之后不再留着旧的结果提示", async () => {
  const won = await loadPage("?demo=won", "100");
  assert.equal(won.status(), "你赢了");
  dispatch(document.querySelector("#new-game"), "click", {});
  assert.equal(won.status(), "");

  const playing = await loadPage("?demo=win", "100");
  keydown(playing.listeners, "ArrowLeft");
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.equal(playing.status(), "你赢了");
  dispatch(document.querySelector("#keep"), "click", {});
  assert.equal(playing.status(), "");
});

test("第二根手指不会走棋，单指滑动仍会走", async () => {
  const page = await loadPage("?demo=win", "100");
  const finger1 = { identifier: 1, clientX: 40, clientY: 40 };
  const finger2 = { identifier: 2, clientX: 160, clientY: 40 };
  touch(page.board, "touchstart", [finger1], [finger1]);
  touch(page.board, "touchstart", [finger1, finger2], [finger2]);
  touch(page.board, "touchend", [finger1], [finger2]);
  touch(page.board, "touchend", [], [finger1]);
  assert.equal(page.score(), "18432");

  const end = { identifier: 3, clientX: 160, clientY: 40 };
  const start = { identifier: 3, clientX: 40, clientY: 40 };
  touch(page.board, "touchstart", [start], [start]);
  touch(page.board, "touchend", [], [end]);
  assert.equal(page.score(), "20480");
});

test("按着 Alt、Ctrl 或 Meta 的方向键不走棋", async () => {
  const page = await loadPage("?demo=win", "100");
  keydown(page.listeners, "ArrowLeft", { altKey: true });
  keydown(page.listeners, "ArrowLeft", { ctrlKey: true });
  keydown(page.listeners, "ArrowLeft", { metaKey: true });
  assert.equal(page.score(), "18432");
  keydown(page.listeners, "ArrowLeft");
  assert.equal(page.score(), "20480");
});

test("普通开局仍会记下已有最高分", async () => {
  const page = await loadPage("", "50");
  assert.equal(page.best(), "50");
  assert.equal(page.stored(), "50");
  assert.equal(page.status(), "");
});
