/*! lazuli.js 1.0.1 – a meticulously overengineered cursor. https://github.com/o10collin/lazuli.js */
(() => {
const HAND = 'a, button, summary, label, select, [role="button"], input:is([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"])';
const TEXT = 'p, h1, h2, h3, h4, h5, h6, li, dt, dd, blockquote, figcaption, pre, code, td, th, address';
const FIELD = 'input, textarea, [contenteditable=""], [contenteditable="true"]';
const CSS_TEXT = `
@media (hover: hover) and (pointer: fine) { html { cursor: var(--lazuli, none) !important; } html * { cursor: inherit !important; } }
.lazuli-drop { position: fixed; left: 0; top: 0; width: 160px; height: 160px; pointer-events: none; z-index: 2147483647; will-change: transform; }
.lazuli-ring { position: fixed; box-sizing: border-box; border: 0 solid #fff; border-radius: 50%; transform: translate(-50%, -50%); mix-blend-mode: difference; pointer-events: none; z-index: 2147483646; }
.lazuli-caret { position: fixed; left: 0; top: 0; z-index: 2147483644; width: 2px; pointer-events: none; will-change: transform; }
.lazuli-caret[hidden] { display: none; }
.lazuli-caret i { display: block; width: 100%; height: 100%; border-radius: 1px; }
.lazuli-mirror { position: fixed; left: 0; top: 0; visibility: hidden; pointer-events: none; }
[data-lazuli-caret] { caret-color: transparent !important; }`;

let current = null;

function lazuli(options = {}) {
  current?.destroy();
  const off = new AbortController(), added = [];
  let dead = false;
  const on = (el, type, fn, opts) => el.addEventListener(type, fn, { ...(opts === true ? { capture: true } : opts), signal: off.signal });
  function add(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
    added.push(el);
    return el;
  }
  const style = document.createElement('style');
  style.textContent = CSS_TEXT;
  document.head.append(style);
  added.push(style);


  // Tuning. Sizes in px, speeds in px/s, times in ms.
  // MORPH_SPEED: above this the arrow turns into the drop, below RESTORE_SPEED it turns back.
  const ARROW_SIZE  = 15;
  const SIZE        = 18;
  const CALM        = 42;
  const TAIL_FOLLOW = 15;
  const TAIL_MAX    = SIZE * 2.15;
  const MORPH_SPEED   = 1100;
  const RESTORE_SPEED = 800;
  const RESTORE_MS    = 20;
  const RING_MS     = 480;
  const FORM_SPEED  = 21;
  const PRESS       = .14;
  const PRESS_STEPS = 14;
  const FORM_STEPS  = 60;

  // Every shape is an outline of N points, so any shape can morph into any other.
  const N = 720, U = SIZE / 296;

  const ARROW = { w: .18, l: .4, r: [.05, .08, .03, .08] };

  function outline({ w, l, r: [tip, wing, neck, end] }) {
    const s = Math.sin(Math.PI / 8), c = Math.cos(Math.PI / 8), k = Math.SQRT1_2;
    const bx = 1 - k, by = k, h = w / 2;
    const meet = (x, y, side) => {
      const d = (x - bx) * c - (y - by) * s, t = (d - side * h) / d;
      return [x + (bx - x) * t, y + (by - y) * t];
    };
    const ex = bx + s * l, ey = by + c * l;
    const corners = [[0, 0, tip], [k, k, wing], [...meet(k, k, 1), neck], [ex + c * h, ey - s * h, end],
      [ex - c * h, ey + s * h, end], [...meet(0, 1, -1), neck], [0, 1, wing]];
    const points = corners.flatMap(([x, y, radius], i) => {
      const n = corners.length, [px, py] = corners[(i + n - 1) % n], [qx, qy] = corners[(i + 1) % n];
      const lp = Math.hypot(px - x, py - y), lq = Math.hypot(qx - x, qy - y);
      const ax = (px - x) / lp, ay = (py - y) / lp, cx = (qx - x) / lq, cy = (qy - y) / lq;
      const a = Math.acos(ax * cx + ay * cy) / 2, t = radius / Math.tan(a), m = Math.hypot(ax + cx, ay + cy);
      const ox = x + (ax + cx) / m * radius / Math.sin(a), oy = y + (ay + cy) / m * radius / Math.sin(a);
      const from = Math.atan2(y + ay * t - oy, x + ax * t - ox);
      let turn = Math.atan2(y + cy * t - oy, x + cx * t - ox) - from;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      return Array.from({ length: 9 }, (_, j) => [
        (ox + Math.cos(from + turn * j / 8) * radius) * ARROW_SIZE,
        (oy + Math.sin(from + turn * j / 8) * radius) * ARROW_SIZE]);
    });

    return { points, x: (bx - .12 * s) * ARROW_SIZE, y: (by - .12 * c) * ARROW_SIZE };
  }
  const { points, ...HOT } = outline(ARROW);
  const POLY = points.map(q => [q[0] - HOT.x, q[1] - HOT.y]);

  function distance(px, py) {
    let d = Infinity, inside = false;
    for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) {
      const [ax, ay] = POLY[i], [bx, by] = POLY[j];
      const ex = bx - ax, ey = by - ay, wx = px - ax, wy = py - ay;
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      if ((ay > py) !== (by > py) && px < (bx - ax) * (py - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -d : d;
  }

  function arrowRadii(offset) {
    let r = Array.from({ length: N }, (_, i) => {
      const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      let lo = 0, hi = 40;
      for (let k = 0; k < 16; k++) {
        const m = (lo + hi) / 2;
        if (distance(c * m, s * m) < offset) lo = m; else hi = m;
      }
      return lo;
    });
    for (let p = 0; p < 1; p++)
      r = r.map((v, i) => (r[(i + N - 1) % N] + 2 * v + r[(i + 1) % N]) / 4);
    return r;
  }
  const ARROW_RADII = arrowRadii(0), RIM = 1.3;
  const ARROW_POINTS = ARROW_RADII.map((r, i) => [HOT.x + Math.cos(i / N * Math.PI * 2) * r, HOT.y + Math.sin(i / N * Math.PI * 2) * r]);

  // Five spots that match on all shapes (tip = index finger, stem = wrist, ...).
  // Between them the points are spread evenly, so each part turns into its counterpart.
  const ARROW_MARKS = [[0, 0], [10.6, 10.6], [7.9, 15.6], [5.4, 16.7], [0, 15]];

  const HAND_ON = options.hand ?? HAND;
  const TEXT_ON = options.text ?? TEXT;

  // Precomputed cursor shapes. The long strings hold no code, only the outline points of hand, I-beam and bar:
  // x and y as 16-bit integers in 1/1000 px, Base64 encoded. Computing them from the paths takes about a second.
  // To change a shape, edit its path below and delete its entry here.
  const DONE = {
    hand: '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',
    beam: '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TvG+4wfxhOPF8EPjiPD64lLwqeIk8FLi/u/14eLvk+HR7yzhy+/B4NHvVeDk7+ffBPB73zLwEN9v8KreufBL3hHx9N128afd5/Fn3WPyNt3n8hbdcvMK3QL0C92V9BDdLPUZ3cb1Jt1l9jjdB/dQ3a33b91X+JXdBPnE3bP5/N1l+j/eGfuO3s776t55/FDfD/213479FuD5/W7gVv7E4Kr+F+H4/mnhQP+74YP/DeLD/2DiAAC04j0AYOJ9AA3iwAC74QgBaeFWARfhqgHE4AcCbuByAhbg8QK134cDUN8yBOre5wSO3psFP95NBvzd/AbE3akHld1TCG/d+QhQ3ZsJON06Cibd1AoZ3WsLEN3+CwvdjgwK3RkNFt2dDTbdGQ5n3YoOp93vDvTdRw9L3pEPqt7ODxDf/A973xwQ598vEFXgNRDB4C8QLOEeEJPhAhD14dwPUuKuD6nieA/64jsPQ+P5DoTjsg6+42cO8OMZDhrkyQ075HcNVeQlDWjk0wxy5IEMduQxDHbk4gt45JQLeuRHC37k+wqC5LEKh+RnCo7kHwqV5NgJnuSSCajkTQmz5AkJv+TGCM3khQjb5EQI7OQFCP3kxwcQ5YoHJeVOBzvlFAdS5dsGbOWkBoblbgaj5ToGweUIBuHl1wUD5qkFJ+Z8BUzmUgVz5ioFm+YEBcXm4ATw5r8EHOegBErngwR452kEqOdQBNjnOgQI6CYEOegUBGvoBASd6PYDz+jqAwHp3wMz6dUDZenNA5fpxgPJ6cED++m9AyzqugNe6rcDj+q2A8DqtgPx6rYDIeu2A1LrtgOC67YDsuu2A+HrtgMR7LYDQOy2A3DstgOf7LYDzuy2A/zstgMr7bYDWe22A4jttgO27bYD5O22AxLutgNA7rYDbu62A5zutgPK7rYD9+62AyXvtgNT77YDgO+2A67vtgPb77YDCPC2AzbwtgNj8LYDkfC2A77wtgPs8LYDGfG2A0bxtgN08bYDovG2A8/xtgP98bYDK/K2A1jytgOG8rYDtPK2A+LytgMQ87YDP/O2A23ztgOc87YDyvO2A/nztgMo9LYDV/S2A4b0tgO29LYD5fS2AxX1tgNF9bYDdfW2A6X1tgPW9bYDB/a2Azj2tgNp9rYDmva2A8z2tgP+9rYDMfe2A2P3tgOW97YDyve2A/33tgMx+LYDZfi2A5r4tgPP+LYDBPm2Azr5tgNw+bYDp/m2A975tgMW+rYDTvq2A4b6tgO/+rYD+fq2AzP7tgNt+7YDqPu2A+T7tgMg/LYDXfy2A5r8tgPZ/LYDGP22A1f9tgOX/bYD2P22Axr+tgNc/rYDoP62A+T+tgMp/7YDb/+2A7X/tgP9/7YDRgC2A48AtgPaALYDJgG2A3IBtgO+AbYDBgK2A04CtgOXArYD4AK2AyoDtgN0A7YDuwO2A/4D',
    bar: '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XPmx7Fz5d+xc+TzsXPkA7Fz5w+tc+YTrXPlF61z5BOtc+cLqXPl+6lz5Oepc+fPpXPmr6Vz5Yulc+RfpXPnK6Fz5e+hc+SvoXvnZ52T5hedv+S/nfvnY5pP5f+as+SbmzPnL5fL5ceUe+hblUfq85Iz6YuTO+grkF/uz42n7YOPD+xDjJfzE4pD8feL+/EDiZ/0P4sX96uEY/s/hZf664a7+quH1/p3hOf+T4Xz/jeG+/4nhAACI4UIAieGEAI3hxwCT4QsBneFSAarhmwG64egBz+E7AurhmQIP4gIDQOJwA33i2wPE4j0EEOOXBGDj6QSz4zIFCuR0BWLkrwW85OIFFuUOBnHlNAbL5VQGJuZtBn/mggbY5pEGL+ecBoXnogbZ56QGK+ikBnvopAbK6KQGF+mkBmLppAar6aQG8+mkBjnqpAZ+6qQGwuqkBgTrpAZF66QGhOukBsPrpAYA7KQGPOykBnfspAax7KQG6+ykBiPtpAZa7aQGkO2kBsXtpAb67aQGLe6kBmDupAaS7qQGxO6kBvTupAYk76QGVO+kBoLvpAaw76QG3u+kBgvwpAY38KQGYvCkBo7wpAa48KQG4vCkBgzxpAY18aQGXvGkBobxpAau8aQG1fGkBvzxpAYj8qQGSfKkBm/ypAaU8qQGufKkBt7ypAYC86QGJvOkBkrzpAZt86QGkPOkBrPzpAbW86QG+POkBhr0pAY89KQGXvSkBn/0pAag9KQGwfSkBuL0pAYC9aQGI/WkBkP1pAZj9aQGgvWkBqL1pAbB9aQG4PWkBv/1pAYe9qQGPfakBlz2pAZ69qQGmfakBrf2pAbV9qQG8/akBhH3pAYv96QGTPekBmr3pAaH96QGpfekBsL3pAbg96QG/fekBhr4pAY3+KQGVPikBnH4pAaO+KQGq/ikBsj4pAbl+KQGAvmkBh75pAY7+aQGWPmkBnX5pAaR+aQGrvmkBsv5pAbo+aQGBfqkBiH6pAY++qQGW/qkBnj6pAaV+qQGsvqkBs/6pAbs+qQGCfukBib7pAZD+6QGYfukBn77pAab+6QGufukBtf7pAb0+6QGEvykBjD8pAZO/KQGbPykBor8pAap/KQGx/ykBub8pAYF/aQGI/2kBkP9pAZi/aQGgf2kBqH9pAbA/aQG4P2kBgD+pAYh/qQGQf6kBmL+pAaD/qQGpP6kBsX+pAbn/qQGCP+kBir/pAZN/6QGb/+kBpL/pAa1/6QG2f+kBv3/pAYhAKQGRQCkBmoApAaPAKQGtACkBtoApAYAAaQGJwGkBk4BpAZ1AaQGnQGkBsUBpAbuAaQGFwKkBkECpAZrAqQGlQKkBsACpAbsAqQGGAOkBkUDpAZyA6QGoAOkBs8DpAb+A6QGLgSkBl8EpAaPBKQGvQSkBuoEpAYYBaQGRgWkBnUFpAakBaQG0QWkBvwF',
  };
  const HAND_SHAPE = contour('hand', 'M-1.35 1.5C-1.5 .5 -.85 0 0 0C.8 0 1.25 .4 1.5 1.2L2.75 5.2C2.9 4.5 3.4 4.1 4.1 4.1C4.9 4.1 5.4 4.5 5.6 5.3C5.8 4.7 6.3 4.35 7 4.35C7.8 4.35 8.3 4.9 8.5 5.8C8.8 5.4 9.2 5.2 9.7 5.2C10.6 5.2 11.1 5.8 11.1 6.8V8.2C11.1 10.2 10.2 11.2 9.4 12.6C9 13.3 8.9 13.7 8.9 14.5C8.9 15.3 8.5 15.7 7.7 15.7H2.8C2 15.7 1.6 15.4 1.4 14.7C1.2 13.9 .7 13.4 .1 12.7L-4.2 8.4C-4.9 7.6 -4.6 6.6 -3.8 6.2C-3.1 5.9 -2.5 6.2 -1.9 6.7L-.1 8.1Z', [[0, 0], [11.1, 7], [8.7, 15.2], [1.8, 15.4], [-4.6, 7.2]]);
  const FINGERS = new Path2D('M3.3 9V12.3M5.5 9V12.3M7.7 9V12.3');
  const BEAM = contour('beam', 'M0 -7.5C.7 -8.5 1.8 -8.95 3.2 -8.95A.95 .95 0 0 1 3.2 -7.05C1.6 -7.05 .95 -6.5 .95 -5.4V5.4C.95 6.5 1.6 7.05 3.2 7.05A.95 .95 0 0 1 3.2 8.95C1.8 8.95 .7 8.5 0 7.5C-.7 8.5 -1.8 8.95 -3.2 8.95A.95 .95 0 0 1 -3.2 7.05C-1.6 7.05 -.95 6.5 -.95 5.4V-5.4C-.95 -6.5 -1.6 -7.05 -3.2 -7.05A.95 .95 0 0 1 -3.2 -8.95C-1.8 -8.95 -.7 -8.5 0 -7.5Z', [[0, -7.5], [.95, 2.4], [4.1, 8], [-4.1, 8], [-.95, 2.4]]);

  function contour(name, d, marks) {
    if (DONE[name]) {
      const v = new Int16Array(Uint8Array.from(atob(DONE[name]), c => c.charCodeAt(0)).buffer);
      return Array.from({ length: N }, (_, i) => [v[2 * i] / 1000, v[2 * i + 1] / 1000]);
    }
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', d);
    const total = el.getTotalLength(), fine = Array.from({ length: 1200 }, (_, i) => el.getPointAtLength(i / 1200 * total));
    const nearest = (list, [x, y]) => list.reduce((b, q, i) => { const v = Math.hypot(q[0] - x, q[1] - y); return v < b[0] ? [v, i] : b; }, [Infinity, 0])[1];
    const there = marks.map(m => nearest(fine.map(q => [q.x, q.y]), m) / 1200 * total), here = ARROW_MARKS.map(m => nearest(ARROW_POINTS, m));
    const out = [];
    here.forEach((first, k) => {
      const next = (k + 1) % here.length, count = (here[next] - first + N) % N, span = (there[next] - there[k] + total) % total;
      const at = [0];
      for (let i = 0; i < count; i++) {
        const p = ARROW_POINTS[(first + i) % N], q = ARROW_POINTS[(first + i + 1) % N];
        at.push(at[i] + Math.hypot(q[0] - p[0], q[1] - p[1]));
      }
      for (let i = 0; i < count; i++) {
        const q = el.getPointAtLength((there[k] + span * at[i] / at[count]) % total);
        out[(first + i) % N] = [q.x, q.y];
      }
    });
    return out;
  }

  const FORMS = {
    arrow: { points: ARROW_POINTS, lines: 0 },
    hand: { points: HAND_SHAPE, lines: 1 },
    text: { points: BEAM, lines: 0 },
  };

  // soft: the shape without details. Morphs pass through it, so fingers and serifs grow last.
  FORMS.arrow.soft = blur(ARROW_POINTS, 26);
  FORMS.hand.soft = blur(HAND_SHAPE, 26);
  FORMS.text.soft = contour('bar', 'M0 -7.8A1.7 1.7 0 0 1 1.7 -6.1V6.1A1.7 1.7 0 0 1 -1.7 6.1V-6.1A1.7 1.7 0 0 1 0 -7.8Z', [[0, -7.8], [1.7, 2.4], [1.2, 7.3], [-1.2, 7.3], [-1.7, 2.4]]);
  function blur(points, sigma) {
    const reach = sigma * 2, weight = Array.from({ length: 2 * reach + 1 }, (_, k) => Math.exp(-((k - reach) ** 2) / (2 * sigma * sigma)));
    const sum = weight.reduce((a, b) => a + b);
    return points.map((_, i) => weight.reduce(([x, y], w, k) => { const q = points[(i + k - reach + N) % N]; return [x + q[0] * w / sum, y + q[1] * w / sum]; }, [0, 0]));
  }
  let over = null, edges = null;
  function formAt(e) {
    const el = e.target, was = over;
    over = el;
    if (!el.closest) return 'arrow';
    if (HAND_ON && el.closest(HAND_ON)) return 'hand';
    if (el.matches(FIELD)) return 'text';
    const text = TEXT_ON ? el.closest(TEXT_ON) : null;
    if (text !== el) return text ? 'text' : 'arrow';
    if (el !== was) {
      const range = document.createRange();
      range.selectNodeContents(el);
      edges = range.getBoundingClientRect();
    }
    return e.clientX >= edges.left - 4 && e.clientX <= edges.right + 4 ? 'text' : 'arrow';
  }

  let form = 'arrow';

  // Way between two shapes: pos 0 = from, pos 1 = form. It can turn around at any time.
  let from = 'arrow', pos = 1, posV = 0, shape = FORMS.arrow;
  let wish = null;
  function become(next) {
    if (next === wish) return;
    wish = null;
    if (next === form) return;
    if (next !== from && pos < 1) {
      wish = next;
      if (pos > .5) return;
      next = from;
    }
    if (next === from) { from = form; pos = 1 - pos; posV = -posV; }
    else { from = form; pos = 0; posV = 0; }
    form = next;
    if (reduced.matches) { pos = 1; posV = 0; }
  }
  const blend = (a, b, e) => {
    if (e <= 0 || e >= 1) return FORMS[e <= 0 ? a : b];
    const A = FORMS[a], B = FORMS[b], over = a === 'text' || b === 'text' ? FORMS.text.soft : null;
    if (over) e = (e + e * e * (3 - 2 * e)) / 2;
    const mix = (v, w, via) => over ? (1 - e) * (1 - e) * v + 2 * e * (1 - e) * via + e * e * w : v + (w - v) * e;
    const all = key => A[key].map(([x, y], i) => { const q = B[key][i], c = over && over[i]; return [mix(x, q[0], c && c[0]), mix(y, q[1], c && c[1])]; });
    return { lines: A.lines + (B.lines - A.lines) * e, points: all('points'), soft: all('soft') };
  };
  function reshape(dt) {
    if (pos === 1) return;
    const w = wish ? 2 * FORM_SPEED : FORM_SPEED;
    for (let i = 0; i < 8; i++) {
      posV += ((1 - pos) * w - 2 * posV) * w * dt / 8;
      pos += posV * dt / 8;
    }
    if (pos > (wish ? .97 : .995)) {
      pos = 1; posV = 0;
      if (wish) { const next = wish; wish = null; become(next); }
    }
  }
  const canvas = add('canvas', 'lazuli-drop');
  let ctx = canvas.getContext('2d'), density = 1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const target = { x: innerWidth / 2, y: innerHeight / 2 };
  const head = { ...target }, soft = { ...target };
  let moves = [];
  let path = [], lag = 0, spine = [], spineLen = 1;
  let fly = null; // actors only: true or false decides about the drop instead of the speed
  let dir = 0, flying = false, slowFor = 0, speed = 0;
  let arrow = 1, arrowV = 0;
  let press = 0, pressV = 0;
  let scale = 0, scaleV = 0, visible = matchMedia('(hover: hover) and (pointer: fine)').matches, pressed = false;
  let last = 0, running = false;

  // A small canvas that travels with the cursor, far cheaper than a fullscreen one.
  const BOX = 160;
  function resize() {
    const dpr = density = devicePixelRatio || 1;
    canvas.width = canvas.height = BOX * dpr;
    last2d = null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wake();
  }

  function step(dt, x, y) {
    const mx = x - head.x, my = y - head.y;
    head.x = x;
    head.y = y;
    const ks = 1 - Math.exp(-CALM * dt), vx = (x - soft.x) * ks, vy = (y - soft.y) * ks;
    soft.x += vx;
    soft.y += vy;
    const kt = reduced.matches ? 1 : 1 - Math.exp(-TAIL_FOLLOW * dt);

    // The tail catches up along the flown path, not straight, so it bends in curves.
    lag = Math.min(TAIL_MAX, (lag + Math.hypot(mx, my)) * (1 - kt));
    const p0 = path[0];
    if (!p0 || Math.hypot(head.x - p0.x, head.y - p0.y) > 0.75) {
      path.unshift({ x: head.x, y: head.y });
      if (path.length > 400) path.length = 400;
    }

    if (dt > 0 && !reduced.matches) {
      speed += (Math.hypot(vx, vy) / dt - speed) * (1 - Math.exp(-32 * dt));
    }
    slowFor = speed < RESTORE_SPEED ? slowFor + dt * 1000 : 0;
    if (fly !== null) flying = fly;
    else if (speed > MORPH_SPEED) flying = true;
    else if (slowFor > RESTORE_MS) flying = false;

    const [k, c] = flying ? [12000, 215] : [2600, 102];
    arrowV += ((flying ? 0 : 1) - arrow) * k * dt - arrowV * c * dt;
    arrow = Math.max(0, arrow + arrowV * dt);

    const s = visible ? (pressed ? 1 - PRESS : 1) : 0;
    scaleV += (s - scale) * 700 * dt - scaleV * 36 * dt;
    scale = Math.max(0, scale + scaleV * dt);
    pressV += ((pressed ? 1 : 0) - press) * 700 * dt - pressV * 36 * dt;
    press += pressV * dt;
    return lag;
  }

  const M = 24;
  // Center line of the drop: evenly spaced points backwards along the path.
  function buildSpine(len) {
    spineLen = Math.max(len, (78 + 26) * U);
    const gap = spineLen / M;
    let px = head.x, py = head.y, need = gap, k = 0;
    let ux = -Math.cos(dir), uy = -Math.sin(dir);
    spine = [{ x: 0, y: 0 }];
    while (spine.length <= M) {
      const q = path[k];
      if (!q) {
        px += ux * need; py += uy * need;
        spine.push({ x: px - head.x, y: py - head.y });
        need = gap;
        continue;
      }
      const dx = q.x - px, dy = q.y - py, l = Math.hypot(dx, dy);
      if (l < need) {
        if (l > 0.01) { ux = dx / l; uy = dy / l; }
        need -= l; px = q.x; py = q.y; k++;
      } else {
        px += dx / l * need; py += dy / l * need;
        spine.push({ x: px - head.x, y: py - head.y });
        need = gap;
      }
    }
    for (let n = 0; n < 6; n++)
      spine = spine.map((q, i) => i === 0 || i === M ? q : {
        x: (spine[i - 1].x + 2 * q.x + spine[i + 1].x) / 4,
        y: (spine[i - 1].y + 2 * q.y + spine[i + 1].y) / 4 });
    if (Math.hypot(spine[3].x, spine[3].y) > 0.5) dir = Math.atan2(-spine[3].y, -spine[3].x);
    let nx = -Math.sin(dir), ny = Math.cos(dir);
    spine.forEach((q, i) => {
      if (i) {
        const a = spine[i - 1], b = spine[Math.min(M, i + 1)];
        const tx = a.x - b.x, ty = a.y - b.y, l = Math.hypot(tx, ty);
        if (l > 0.01) { nx = -ty / l; ny = tx / l; }
      }
      q.nx = nx; q.ny = ny;
    });
  }

  // Outline between shape and drop.
  function trace(border, len) {
    const stretch = len / TAIL_MAX;
    const r = (78 - 20 * stretch) * U + border * (1 - 0.35 * stretch);
    const L = Math.max(r, len), cone = Math.min(1, (L - r) / (1.5 * r));
    const cd = Math.cos(dir), sd = Math.sin(dir);
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, p = a - dir;
      let x = Math.cos(p) * r, y = Math.sin(p) * r;
      if (x < 0) {
        const t = -x / r;
        const w = (1 - t) * (1 + 0.35 * t);
        x = -L * t;
        y = Math.sign(y) * (Math.abs(y) * (1 - cone) + r * w * cone);
      }
      let bx = x * cd - y * sd, by = x * sd + y * cd;
      if (x < 0) {
        const f = Math.min(M, -x / spineLen * M), j = Math.min(M - 1, f | 0), g = f - j;
        const A = spine[j], B = spine[j + 1];
        const sx = A.x + (B.x - A.x) * g + (A.nx + (B.nx - A.nx) * g) * y;
        const sy = A.y + (B.y - A.y) * g + (A.ny + (B.ny - A.ny) * g) * y;
        bx += (sx - bx) * cone;
        by += (sy - by) * cone;
      }
      let [ax, ay] = shape.points[i];
      if (arrow < 1) {
        const [sx, sy] = shape.soft[i];
        ax = sx + (ax - sx) * arrow;
        ay = sy + (ay - sy) * arrow;
      }
      bx += HOT.x;
      by += HOT.y;
      ctx.lineTo(bx + (ax - bx) * arrow, by + (ay - by) * arrow);
    }
    ctx.closePath();
  }

  let last2d = null, lastTop = null;
  // macOS puts its cursor on whole points, rounded down, even when the mouse is in between. The drawn one has to
  // follow the same rule, or it would jump when the system cursor takes over.
  const mac = /Mac/.test(navigator.platform);
  function blit(f, top = null) {
    const dpr = devicePixelRatio || 1, snap = v => Math.round(v * dpr) / dpr;
    const zoomed = dpr / Math.max(1, Math.round(dpr)), spot = v => mac ? Math.floor(v * zoomed + .001) / zoomed : v;
    // The tip always sits in the middle of the canvas. If the frame moved with the drop, picture and position
    // could reach the screen at different times and the cursor would twitch.
    canvas.style.transform = `translate3d(${snap(spot(head.x) - BOX / 2)}px, ${snap(spot(head.y) - BOX / 2)}px, 0)`;
    if (f === last2d && top === lastTop) return;
    last2d = f; lastTop = top;
    ctx.clearRect(0, 0, BOX, BOX);
    for (const q of top ? [f, top] : [f]) ctx.drawImage(q.pic, BOX / 2 - q.hx, BOX / 2 - q.hy, q.pic.width / q.k, q.pic.height / q.k);
  }

  let halo = document.createElement('canvas'), halo2d = halo.getContext('2d', { willReadFrequently: true });

  // Body brightens first, then the rim darkens, so they never meet in muddy grey.
  const ramp = (w, from, to) => { const t = Math.max(0, Math.min(1, (w - from) / (to - from))); return t * t * (3 - 2 * t); };
  const grey = v => { v = Math.round(v * 255); return `rgb(${v},${v},${v})`; };

  let tint = options.color ?? 'white';
  let dark = 1, alone = false;                 // strength of the shadow, and whether to draw nothing else
  function glyph(x, y, size, d) {
    const a = Math.min(1, arrow), hand = shape.lines * a;
    const white = tint === 'black' ? 0 : 1;
    const body = grey(ramp(white, 0, .65)), rim = grey(1 - ramp(white, .4, 1));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${.45 * dark})`;
    ctx.shadowBlur = 9 * density;
    ctx.shadowOffsetY = 3 * density;
    const page = ctx, m = ctx.getTransform(), side = Math.ceil(BOX * density);
    if (halo.width < side) halo.width = halo.height = side;
    ctx = halo2d;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const w = Math.min(side, page.canvas.width), h = Math.min(side, page.canvas.height);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(m);
    ctx.lineJoin = 'round';
    ctx.fillStyle = ctx.strokeStyle = rim;
    trace(26 * U, d);
    ctx.fill();
    if (a > .01) { ctx.lineWidth = 2 * RIM * a; ctx.stroke(); }
    ctx = page;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const aside = alone ? 4096 : 0; // only the shadow falls into the picture
    ctx.shadowOffsetX = aside;
    ctx.drawImage(halo, 0, 0, w, h, -aside, 0, w, h);
    ctx.restore();
    if (aside) { ctx.restore(); return; }
    trace(0, d);
    ctx.fillStyle = body;
    ctx.fill();
    const lines = Math.min(1, (hand - .6) / .35);
    if (lines > 0) {
      ctx.clip();
      ctx.strokeStyle = rim;
      ctx.lineCap = 'round';
      ctx.lineWidth = .9 * lines;
      ctx.stroke(FINGERS);
    }
    ctx.restore();
  }

  let sharp = 0;
  // Arrow, hand and I-beam are real system cursors, rendered to images: zero latency.
  // 32 px, because browsers reject larger images near the window edge.
  const LEVELS = 8;
  function pointer(size, a, b, step, level) {
    const wide = a === 'text' || b === 'text', hx = wide ? 12 : 7, hy = wide ? 13 : 4;
    const k = sharp, picture = (only, strength, W, H, x, y) => {
      const keep = [ctx, density, arrow, dir, spine, spineLen, shape, dark, alone], c = document.createElement('canvas');
      arrow = 1; dark = strength; alone = only;
      c.width = W * k; c.height = H * k;
      ctx = c.getContext('2d', { willReadFrequently: true }); density = k;
      ctx.scale(k, k);
      buildSpine(0);
      shape = blend(a, b, step / FORM_STEPS);
      glyph(x, y, size, 0);
      [ctx, density, arrow, dir, spine, spineLen, shape, dark, alone] = keep;
      return c;
    };
    const c = picture(false, level / LEVELS, 32, 32, hx, hy);
    const url = `url(${c.toDataURL()})`, spot = `${hx} ${hy}, default`;
    const img = new Image();
    img.src = url.slice(4, -1); ready.push(img);
    let shade = null;                          // the rest of the shadow, for the page to draw
    const f = { get shade() { return shade ||= { pic: picture(true, 1 - level / LEVELS, 48, 56, 20, 22), hx: 20, hy: 22, k }; }, pic: c, k, hx, hy, css: `${asSet ? `${asSet}(${url} ${k}x)` : url} ${spot}` };
    const done = () => { f.ready = true; wake(); };
    if (img.decode) img.decode().then(done, done); else f.ready = true;
    return f;
  }
  let cache = {}, ready = [], queue = [];
  const crisp = () => Math.max(1, Math.ceil(devicePixelRatio || 1));
  const asSet = ['image-set', '-webkit-image-set'].find(f => CSS.supports('cursor', `${f}(url(data:,) 2x) 1 1, default`));

  // The drop changes every frame, so it is drawn on the page instead.
  const airReal = document.createElement('canvas'), airReal2d = airReal.getContext('2d', { willReadFrequently: true });
  function flight(d, zoom = 1, air = airReal, air2d = airReal2d) {
    buildSpine(d);
    let l = -20, r = 28, t = -22, b = 34;
    if (d > .5) for (const q of spine) {
      l = Math.min(l, HOT.x + q.x - 14); r = Math.max(r, HOT.x + q.x + 14);
      t = Math.min(t, HOT.y + q.y - 11); b = Math.max(b, HOT.y + q.y + 17);
    }
    const hx = Math.ceil(-l), hy = Math.ceil(-t), W = hx + Math.ceil(r), H = hy + Math.ceil(b), k = crisp() * zoom;
    const keep = [ctx, density, shape];
    air.width = W * k; air.height = H * k;
    ctx = air2d; density = k;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    shape = blend(from, form, pos);
    glyph(hx, hy, scale, d);
    [ctx, density, shape] = keep;
    return { pic: air, hx, hy, k };
  }

  function native(down, a, b, step, level = LEVELS) {
    if (step >= FORM_STEPS) { a = b; step = 0; }
    if (step <= 0) { b = a; step = 0; }
    if (a > b) { [a, b] = [b, a]; step = FORM_STEPS - step; }
    const k = crisp();
    if (k !== sharp) { sharp = k; cache = {}; ready = []; }
    return cache[[tint, down, a, b, step, level].join('|')] ||= pointer(1 - PRESS * down / PRESS_STEPS, a, b, step, level);
  }

  const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 4 }), 30));
  // Prepare all in-between images while the browser is idle, in small bites.
  function work(time) {
    const until = performance.now() + 3;
    do { const job = queue.shift(); if (job) native(...job); } while (queue.length && time.timeRemaining() > 2 && performance.now() < until);
    if (queue.length) idle(work);
  }
  function plan(pairs) {
    if (!queue.length) idle(work);
    for (const [a, b] of pairs) for (let i = 0; i <= FORM_STEPS; i++) queue.push([0, a, b, i]);
    for (const f of new Set(pairs.flat())) for (let i = -1; i <= PRESS_STEPS + 1; i++) queue.push([i, f, f, 0]);
  }
  function planAll() {
    plan([['arrow', 'hand'], ['arrow', 'text'], ['hand', 'text']]);
  }
  planAll();
  // With the mouse at rest, Chrome swaps the cursor only every 20 ms. A tiny layout
  // change makes it look again on every frame.
  const nudge = add('i', '');
  let beat = false;
  nudge.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;contain:strict;visibility:hidden;pointer-events:none';
  let shown = '', drawn = false;
  // After a flight the drawn cursor stays until the mouse rests. Then the system cursor appears exactly below it,
  // without a shadow, so it doesn't matter that the browser shows it a bit late. After that the shadow moves over
  // in small steps. From then on everything is system cursor again and nothing lags behind.
  let held = false, both = false, level = LEVELS, stepAt = 0, swapAt = 0;
  function present(d) {
    const down = Math.max(-1, Math.min(PRESS_STEPS + 1, Math.round(press * PRESS_STEPS))) || 0;

    const busy = flying || Math.abs(arrow - 1) > .015 || Math.abs(arrowV) > 1;
    const time = performance.now();
    if (busy) { held = true; stepAt = time; }
    else if (!visible || time - stepAt > 300) held = false; // a real rest, not just a slow hand
    const drop = busy || held || down && pos < 1;
    const image = n => native(down, from, form, Math.round(pos * FORM_STEPS), n);
    if (!drop) {
      if (!visible || pos < 1 || down) level = LEVELS;
      else if (shown === 'none') level = 0;
      else if (level < LEVELS) {
        if (stepAt > swapAt) level = LEVELS;   // moving again: finish at once
        else if (time - swapAt > (both ? 50 : 30) && image(level + 1).ready) { both = false; level++; swapAt = time; }
      }
      if (level === LEVELS) both = false;
    }
    const f = drop ? flight(d) : image(level), css = f.css && (f.ready || shown !== 'none') ? f.css : 'none'; // wait until the image is loaded
    if (css !== shown) {
      if (shown === 'none' && level < LEVELS) { both = true; swapAt = time; image(LEVELS); }
      shown = css;
      document.documentElement.style.setProperty('--lazuli', css);
      nudge.style.width = (beat = !beat) ? '1px' : '2px';
    }
    if (visible && (css === 'none' || level < LEVELS)) {
      // While both show, the page draws the very same image at the very same place
      if (!f.css) blit(f); else if (css === 'none') blit(flight(d)); else blit(f.shade, both ? f : null);
      drawn = true;
    } else if (drawn) {                        // emptied, not hidden: showing it again would take the browser a moment
      ctx.clearRect(0, 0, BOX, BOX);
      last2d = null;
      drawn = false;
    }
  }

  function frame(now) {
    let dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60, d = 0;
    last = now;
    // Small fixed steps: feels the same at 60 and 120 Hz.
    const n = Math.max(1, Math.ceil(dt / 0.004));
    const way = [{ ...head }, ...moves, target], end = way.length - 1;
    moves = [];
    for (let i = 1; i <= n; i++) {
      const f = i / n * end, j = Math.min(end - 1, f | 0), a = way[j], b = way[j + 1];
      d = step(dt / n, a.x + (b.x - a.x) * (f - j), a.y + (b.y - a.y) * (f - j));
    }
    reshape(dt);
    present(d);

    const goal = visible ? (pressed ? 1 - PRESS : 1) : 0;
    const resting = pos === 1 && !flying && !held && level === LEVELS && d < 0.05 &&
      Math.hypot(target.x - head.x, target.y - head.y) < 0.05 &&
      Math.abs(arrow - 1) < 0.001 && Math.abs(arrowV) < 0.01 &&
      Math.abs(scale - goal) < 0.001 && Math.abs(scaleV) < 0.01 &&
      Math.abs(press - (pressed ? 1 : 0)) < 0.005 && Math.abs(pressV) < 0.05;
    if (resting || dead) running = false; else requestAnimationFrame(frame);
  }

  function wake() {
    if (running || dead) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  function ring(x, y) {
    if (options.ring === false) return;
    const el = document.createElement('div'), from = SIZE * 0.24 + 'px', to = SIZE * 1.94 + 'px';
    el.className = 'lazuli-ring';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    document.body.append(el);
    el.animate([
      { width: from, height: from, borderWidth: '3px', opacity: 0.9 },
      { width: to, height: to, borderWidth: '1.2px', opacity: 0 },
    ], { duration: RING_MS, easing: 'cubic-bezier(.2, .7, .3, 1)' }).onfinish = () => el.remove();
  }

  function moveTo(e) {
    if (e.pointerType === 'touch') return;
    if (visible && e.getCoalescedEvents) for (const q of e.getCoalescedEvents()) moves.push({ x: q.clientX, y: q.clientY });
    if (e.clientX !== target.x || e.clientY !== target.y) stepAt = performance.now();
    target.x = e.clientX;
    target.y = e.clientY;
    become(formAt(e));
    if (!visible) {
      visible = true;
      Object.assign(head, target);
      Object.assign(soft, target);
      moves = [];
      path = [];
      lag = 0;
    }
    wake();
  }
  on(window, 'pointermove', e => {
    if (pressed && e.pointerType !== 'touch' && !e.buttons) release(); // let go where the page didn't hear about it
    moveTo(e);
  }, { passive: true });
  on(window, 'pointerdown', e => {
    moveTo(e);
    pressed = e.pointerType !== 'touch';
    ring(e.clientX, e.clientY);
    wake();
  });
  const release = () => { pressed = false; wake(); };
  on(window, 'pointerup', release);
  on(window, 'pointercancel', release);
  on(window, 'blur', release);
  on(document.documentElement, 'pointerleave', e => {
    if (e.pointerType === 'mouse') { visible = false; wake(); }
  });
  on(window, 'resize', resize);

  // ---- Text caret: glides to its new place instead of jumping ----
  // The native caret is made transparent and redrawn on top. Fields that don't reveal their caret
  // position (email, number, date) and touch devices keep the native one.
  const GLIDE_MS = 95, CARET_WIDTH = 2;
  const COPY = ['font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-variant', 'font-kerning', 'font-feature-settings',
    'font-variation-settings', 'font-optical-sizing', 'letter-spacing', 'word-spacing', 'line-height', 'text-transform', 'text-indent', 'text-align',
    'text-rendering', 'tab-size', 'direction', 'word-break', 'overflow-wrap', 'line-break'];
  if (options.caret !== false && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const caret = add('div', 'lazuli-caret'), bar = document.createElement('i');
    caret.append(bar);
    const mirror = add('div', 'lazuli-mirror'), copy = document.createTextNode('');
    mirror.append(copy);
    const blink = bar.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0, offset: .62 }, { opacity: 0, offset: .88 }, { opacity: 1 }],
      { duration: 1100, iterations: Infinity });
    blink.pause();
    let field = null, placed = '', jump = true, asked = false, typed = 0;

    const editable = el => el.isContentEditable || !el.readOnly && !el.disabled &&
      (el.localName === 'textarea' || el.localName === 'input' && /^(text|search|url|tel|password)$/.test(el.type));

    // Caret box in window coordinates, null while there is none (text selected, scrolled away)
    function locate() {
      const box = field.getBoundingClientRect();
      let q;
      if (field.isContentEditable) {
        const sel = getSelection();
        if (!sel.rangeCount || !sel.isCollapsed || !field.contains(sel.anchorNode)) return null;
        const range = sel.getRangeAt(0), rects = range.getClientRects();
        q = rects[rects.length - 1];
        if (!q?.height) {                      // empty line: no text to measure
          const node = range.startContainer, el = node.nodeType === 1 ? node : node.parentElement;
          const child = node.childNodes[range.startOffset], br = child?.localName === 'br' && child.getBoundingClientRect();
          if (br && br.height) q = br;
          else {
            const c = getComputedStyle(el), b = el.getBoundingClientRect(), size = parseFloat(c.fontSize) * 1.2, line = parseFloat(c.lineHeight) || size;
            q = { left: b.left + parseFloat(c.borderLeftWidth) + parseFloat(c.paddingLeft), top: b.top + parseFloat(c.borderTopWidth) + parseFloat(c.paddingTop) + (line - size) / 2, height: size };
          }
        }
        q = { x: q.left, y: q.top, h: q.height };
      } else {
        const at = field.selectionStart;
        if (at === null || at !== field.selectionEnd) return null;
        const c = getComputedStyle(field), multi = field.localName === 'textarea', px = name => parseFloat(c.getPropertyValue(name)) || 0;
        const scale = field.offsetWidth ? box.width / field.offsetWidth : 1;
        const bl = px('border-left-width'), bt = px('border-top-width'), pl = px('padding-left'), pt = px('padding-top');
        // Not clientWidth for inputs: Chrome leaves out their padding there. Textareas need it for the scrollbar
        const width = (multi ? field.clientWidth : field.offsetWidth - bl - px('border-right-width')) - pl - px('padding-right');
        const height = field.offsetHeight - bt - px('border-bottom-width') - pt - px('padding-bottom');
        for (const name of COPY) mirror.style.setProperty(name, c.getPropertyValue(name));
        mirror.style.whiteSpace = multi ? 'pre-wrap' : 'pre';
        mirror.style.width = width + 'px';
        copy.data = (field.type === 'password' ? '\u2022'.repeat(field.value.length) : field.value) + '\u200b';
        const range = document.createRange();
        range.setStart(copy, at);
        const rects = range.getClientRects(), r = rects[rects.length - 1] || mirror.getBoundingClientRect(), m = mirror.getBoundingClientRect();
        const shift = multi ? 0 : (height - m.height) / 2; // single lines are centered vertically
        q = {
          x: box.left + (bl + pl + r.left - m.left - field.scrollLeft) * scale,
          y: box.top + (bt + pt + shift + r.top - m.top - field.scrollTop) * scale,
          h: r.height * scale,
        };
        copy.data = '';
      }
      for (let el = field; el && el !== document.body && el !== document.documentElement; el = el.parentElement) { // cut off by a scrolling parent?
        if (el !== field && getComputedStyle(el).overflow === 'visible') continue;
        const b = el.getBoundingClientRect(), mid = q.y + q.h / 2;
        if (q.x < b.left - 1 || q.x > b.right + 1 || mid < b.top || mid > b.bottom) return null;
      }
      return q;
    }
    function draw() {
      asked = false;
      if (!field || dead) return;
      const q = locate(), snap = v => Math.round(v * devicePixelRatio) / devicePixelRatio;
      caret.hidden = !q;
      if (!q) { placed = ''; jump = true; return; }
      const next = `translate3d(${snap(q.x - CARET_WIDTH / 2)}px, ${snap(q.y)}px, 0)`, h = snap(q.h) + 'px';
      if (next + h === placed) { jump = false; return; }
      placed = next + h;
      caret.style.transition = jump || reduced.matches ? 'none' : `transform ${GLIDE_MS}ms cubic-bezier(.25, .7, .3, 1), height ${GLIDE_MS}ms ease-out`;
      caret.style.transform = next;
      caret.style.height = h;
      jump = false;
      blink.currentTime = 0;                   // stays solid while it moves
      blink.play();
    }
    const ask = () => { if (field && !asked) { asked = true; requestAnimationFrame(draw); } };
    const follow = () => { if (performance.now() - typed > 150) jump = true; ask(); }; // scrolling: stick to the text, unless typing caused it
    const watch = new ResizeObserver(follow);
    function leave() {
      if (!field) return;
      field.removeAttribute('data-lazuli-caret');
      watch.disconnect();
      field = null; placed = '';
      caret.hidden = true;
      blink.pause();
    }
    function enter(el) {
      leave();
      if (!el || !editable(el)) return;
      field = el;
      const c = getComputedStyle(el);
      bar.style.background = c.caretColor && c.caretColor !== 'auto' ? c.caretColor : c.color;
      el.setAttribute('data-lazuli-caret', '');
      watch.observe(el);
      watch.observe(document.body);
      jump = true;
      ask();
    }
    caret.hidden = true;
    on(window, 'focusin', e => enter(e.target));
    on(window, 'focusout', leave);
    on(window, 'input', () => { typed = performance.now(); ask(); }, true);
    on(document, 'selectionchange', ask);
    on(window, 'scroll', follow, { capture: true, passive: true });
    on(window, 'resize', follow);
    off.signal.addEventListener('abort', leave);
    if (document.activeElement !== document.body) enter(document.activeElement);
  }

  // The page moved under a resting mouse: look again what is below it
  let looking = false;
  on(window, 'scroll', () => {
    if (!visible || looking) return;
    looking = true;
    requestAnimationFrame(() => {
      looking = false;
      const el = document.elementFromPoint(target.x, target.y);
      if (el && !dead) { become(formAt({ target: el, clientX: target.x, clientY: target.y })); wake(); }
    });
  }, { capture: true, passive: true });

  resize();

  // A second cursor with the same physics, moved by code instead of the mouse, for demos.
  // It borrows the state of the real one for a moment and gives it back.
  function actor({ color = 'black', zoom = 1 } = {}) {
    let mine = null, placed = false, d = 0;
    const air = document.createElement('canvas'), air2d = air.getContext('2d'), glow = document.createElement('canvas'), glow2d = glow.getContext('2d');
    const save = () => ({ head: { ...head }, soft: { ...soft }, path, lag, spine, spineLen, dir, flying, slowFor, speed, arrow, arrowV,
      press, pressV, scale, scaleV, visible, pressed, form, from, pos, posV, shape, wish, tint, fly });
    const load = s => {
      Object.assign(head, s.head); Object.assign(soft, s.soft);
      ({ path, lag, spine, spineLen, dir, flying, slowFor, speed, arrow, arrowV,
        press, pressV, scale, scaleV, visible, pressed, form, from, pos, posV, shape, wish, tint, fly } = s);
    };
    const start = (x, y) => ({ head: { x, y }, soft: { x, y }, path: [], lag: 0, spine: [], spineLen: 1, dir: 0, flying: false, slowFor: 0, speed: 0, arrow: 1, arrowV: 0,
      press: 0, pressV: 0, scale: 1, scaleV: 0, visible: true, pressed: false, form: 'arrow', from: 'arrow', pos: 1, posV: 0, shape: FORMS.arrow, wish: null, tint: color, fly: null });
    const borrow = fn => { const real = save(); load(mine); try { return fn(); } finally { mine = save(); load(real); } };
    return {
      set color(value) { mine ||= start(0, 0); mine.tint = color = value; },
      /** Move to x, y within dt seconds. shape: 'arrow', 'hand' or 'text'. drop: true or false, by speed if left out */
      move(x, y, dt, shape = 'arrow', down = false, drop = null) {
        if (!placed) { placed = true; mine = start(x, y); }
        borrow(() => {
          become(shape); pressed = down; fly = drop;
          const n = Math.max(1, Math.ceil(dt / .004)), { x: ox, y: oy } = head;
          for (let i = 1; i <= n; i++) d = step(dt / n, ox + (x - ox) * i / n, oy + (y - oy) * i / n);
          reshape(dt);
        });
      },
      /** Draw it with the hotspot at x, y */
      draw(to, x, y) {
        mine ||= start(0, 0);
        const f = borrow(() => {
          const keep = [halo, halo2d];
          [halo, halo2d] = [glow, glow2d];
          try { return flight(d, zoom, air, air2d); } finally { [halo, halo2d] = keep; }
        }), s = zoom / f.k;
        to.drawImage(f.pic, x - f.hx * zoom, y - f.hy * zoom, f.pic.width * s, f.pic.height * s);
      },
    };
  }

  return current = {
    actor,
    /** Outline on the way from shape a to b ('arrow', 'hand', 'text'), p from 0 to 1 */
    outline: (a, b, p) => blend(a, b, p).points,
    /** 'white' or 'black' */
    get color() { return tint; },
    set color(value) { if (value === tint) return; tint = value; queue = []; planAll(); wake(); },
    destroy() {
      dead = true;
      queue = [];
      off.abort();
      for (const el of added) el.remove();
      document.documentElement.style.removeProperty('--lazuli');
      if (current === this) current = null;
    },
  };
}

if (typeof module === 'object' && module.exports) module.exports = lazuli;
else globalThis.lazuli = lazuli;
})();
