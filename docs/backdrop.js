/* The moving dots behind every page, as on p3rk5.com (the owner, 2026-12-18).

   This script draws, and that is all it does. It keeps nothing in the browser, sends nothing anywhere, and asks no
   server for anything. It knows where the pointer is only while it draws the dots near it, and forgets it at once.

   Tide (dark): the dots lie on still water. The pointer rests on it like a fingertip: the dots around it part and
   light up, and moving it sends soft waves out that sway the dots they pass.
   Frost (light): the dots lie blurred behind frosted glass. The pointer rubs the glass clear: the dots under it
   sharpen and take colour, and the path it took frosts over again behind it.
   Nothing moves until the reader does. For anyone whose device asks for less motion, it is the dots alone, still.
   Without this script the stylesheet draws the same dots, still. */
(() => {
  "use strict";

  const root = document.documentElement;
  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const deviceLight = window.matchMedia("(prefers-color-scheme: light)");
  const TAU = Math.PI * 2;
  const GAP = 30;             /* one dot per square this size */
  const CELL = GAP / 4;       /* the water is worked out on a finer grid; every fourth point is a dot */
  const SPEED = 0.25;         /* how fast waves travel; above 0.5 the sums run away */
  const SHEEN = 0.275;        /* how brightly the lit side of a wave shows */
  const LEAN = 22;            /* how far a dot sways on a slope */
  const NEAR = 105;           /* water: how far from the pointer the dots part and light up */
  const REACH = 115;          /* frost: how far from the pointer the glass is clear */
  const FROSTS = 0.967;       /* frost: how much of a rubbed path is still clear a moment later */
  const CALM = 0.008;         /* water flatter than this counts as still */

  let canvas = null, ctx = null;
  let w = 0, h = 0, dpr = 1, scene = "water";
  let dot = "", hot = "", hot2 = "";
  let cols = 0, rows = 0;
  /* One grid of numbers serves both looks. On water it is the height of each point, now and a moment ago, and how
     fast each point dies down. On frost it is how clear the glass is there. */
  let cur = null, prev = null, hold = null;
  let sheen = null, sheenCtx = null, sheenImg = null;   /* the grid as a picture, drawn small and stretched to fit */
  let grain = null;                                     /* the frost on the glass */
  let frame = 0, last = 0, owed = 0, swell = 0;
  const ptr = { x: -999, y: -999, seen: false, glow: 0, want: 0 };
  const lamp = { x: -999, y: -999 };

  /* Frost when the page wears Frost; water for Tide. The theme script names the theme on the page. */
  const frosted = () => {
    const worn = root.getAttribute("data-theme");
    return worn ? worn === "frost" : deviceLight.matches;
  };
  /* Full strength at the top of the window, a little under half at the bottom. */
  const fadeAt = (y) => 1 - 0.55 * Math.min(1, Math.max(0, y / h));
  /* Start the loop if it is at rest. It stops itself once everything has settled. */
  const wake = () => {
    if (frame || lessMotion.matches) return;
    last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  };

  /* ── Water ── */

  /* Press the water down (or lift it) around a point. On frost: rub the glass clear there. */
  function press(x, y, amount, spread, most = 1.3) {
    if (!cur) return;
    const cx = x / CELL, cy = y / CELL;
    const x0 = Math.max(1, Math.floor(cx - spread)), x1 = Math.min(cols - 2, Math.ceil(cx + spread));
    const y0 = Math.max(1, Math.floor(cy - spread)), y1 = Math.min(rows - 2, Math.ceil(cy + spread));
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const d2 = ((gx - cx) * (gx - cx) + (gy - cy) * (gy - cy)) / (spread * spread);
        if (d2 >= 1) continue;
        const i = gy * cols + gx;
        cur[i] = Math.max(-most, Math.min(most, cur[i] + amount * (1 - d2) * (1 - d2)));
      }
    }
    swell = Math.max(swell, Math.abs(amount));
  }
  /* The pointer drawn through the water from one place to the next. A slow pointer barely disturbs it; a quick one
     leaves a wake. */
  function stir(x0, y0, x1, y1) {
    const far = Math.hypot(x1 - x0, y1 - y0);
    if (far < 0.5 || far > 260) return;
    const steps = Math.max(1, Math.ceil(far / CELL));
    const amount = -0.006 * Math.min(1, far / CELL);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      press(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, amount, 4.5);
    }
  }
  /* Move every point of the water on by one sixtieth of a second. */
  function step() {
    const W = cols;
    let most = 0;
    for (let gy = 1; gy < rows - 1; gy++) {
      let i = gy * W + 1;
      for (let gx = 1; gx < W - 1; gx++, i++) {
        const c = cur[i];
        const v = (2 * c - prev[i] + SPEED * (cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W] - 4 * c)) * hold[i];
        prev[i] = v;
        if (v > most) most = v; else if (-v > most) most = -v;
      }
    }
    const was = cur;
    cur = prev;
    prev = was;
    swell = most;
  }
  function drawWater() {
    const W = cols;
    ctx.clearRect(0, 0, w, h);

    /* The lit side of each wave, as a soft sheen. */
    const data = sheenImg.data;
    for (let gy = 1; gy < rows - 1; gy++) {
      const f = fadeAt(gy * CELL) * 255;
      let i = gy * W + 1;
      for (let gx = 1; gx < W - 1; gx++, i++) {
        const slope = (cur[i - 1] - cur[i + 1]) + (cur[i - W] - cur[i + W]);
        data[i * 4 + 3] = slope > 0 ? Math.min(0.022, slope * SHEEN) * f : 0;
      }
    }
    sheenCtx.putImageData(sheenImg, 0, 0);
    ctx.drawImage(sheen, -CELL / 2, -CELL / 2, W * CELL, rows * CELL);
    const on = ptr.glow > 0.004;
    if (on) light(lamp.x, lamp.y, 165, hot, 0.011 * ptr.glow);

    /* The dots. One on flat water is plain. One on a wave sways with the slope and lights up. Those around the
       pointer part from it and light up, the nearest the most. */
    ctx.fillStyle = dot;
    const lit = [];
    for (let gy = 2; gy < rows - 1; gy += 4) {
      const y = gy * CELL;
      ctx.globalAlpha = fadeAt(y);
      let i = gy * W + 2;
      for (let gx = 2; gx < W - 1; gx += 4, i += 4) {
        const x = gx * CELL;
        const sx = cur[i + 1] - cur[i - 1], sy = cur[i + W] - cur[i - W];
        let e = Math.abs(cur[i]) * 3 + (Math.abs(sx) + Math.abs(sy)) * 2.4;
        let ox = -sx * LEAN, oy = -sy * LEAN;
        if (on) {
          const dx = x - lamp.x, dy = y - lamp.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < NEAR * NEAR) {
            const d = Math.sqrt(d2) || 1;
            const k = (1 - d / NEAR) * (1 - d / NEAR) * ptr.glow;
            e += k * 0.3;
            ox += (dx / d) * k * 2.5;
            oy += (dy / d) * k * 2.5;
          }
        }
        if (e > 0.03) lit.push(x + ox, y + oy, Math.min(1, e));
        else ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
      }
    }
    ctx.globalAlpha = 1;
    for (let n = 0; n < lit.length; n += 3) {
      const e = lit[n + 2];
      ctx.fillStyle = `rgba(${hot}, ${((0.15 + 0.28 * e) * fadeAt(lit[n + 1])).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lit[n], lit[n + 1], 0.85 + 1.5 * e, 0, TAU);
      ctx.fill();
    }
  }

  /* ── Frost ── */

  function makeGrain() {
    const size = 128;
    const tile = document.createElement("canvas");
    tile.width = tile.height = size;
    const tctx = tile.getContext("2d");
    const img = tctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const o = i * 4;
      if (Math.random() < 0.5) {            /* a speck of ice */
        img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
        img.data[o + 3] = Math.random() * 90;
      } else {                              /* a speck of shadow */
        img.data[o] = 40; img.data[o + 1] = 60; img.data[o + 2] = 100;
        img.data[o + 3] = Math.random() * 15;
      }
    }
    tctx.putImageData(img, 0, 0);
    grain = ctx.createPattern(tile, "repeat");
  }
  function light(x, y, r, rgb, strength) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${strength.toFixed(3)})`);
    g.addColorStop(0.5, `rgba(${rgb}, ${(strength * 0.42).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  /* The pointer rubbed across the glass from one place to the next. */
  function rub(x0, y0, x1, y1) {
    const far = Math.hypot(x1 - x0, y1 - y0);
    if (far < 0.5 || far > 260) return;
    const steps = Math.max(1, Math.ceil(far / (CELL * 2)));
    const amount = 0.075 * Math.min(1, far / (CELL * 2));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      press(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, amount, 6.5, 0.5);
    }
  }
  /* The glass frosts over again, a little each moment. */
  function refrost(beats) {
    const keep = Math.pow(FROSTS, beats);
    let most = 0;
    for (let i = 0; i < cur.length; i++) {
      const v = cur[i] * keep;
      cur[i] = v;
      if (v > most) most = v;
    }
    swell = most;
  }
  function drawFrost() {
    const W = cols;
    ctx.clearRect(0, 0, w, h);
    const on = ptr.glow > 0.004;
    /* Colour shows through wherever the glass is clear: along the rubbed path, and under the pointer. */
    if (swell > 0) {
      const data = sheenImg.data;
      for (let gy = 1; gy < rows - 1; gy++) {
        const f = fadeAt(gy * CELL) * 255 * 0.055;
        let i = gy * W + 1;
        for (let gx = 1; gx < W - 1; gx++, i++) data[i * 4 + 3] = cur[i] * f;
      }
      sheenCtx.putImageData(sheenImg, 0, 0);
      ctx.drawImage(sheen, -CELL / 2, -CELL / 2, W * CELL, rows * CELL);
    }
    if (on) light(lamp.x, lamp.y, 175, hot, 0.015 * ptr.glow);
    /* The frost on the glass: one speck to a point, whatever the screen. */
    if (grain) {
      const k = dpr >= 2 ? 2 : 1;
      ctx.save();
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, canvas.width / k, canvas.height / k);
      ctx.restore();
    }
    /* The dots: soft and pale behind the frost, sharp and coloured where the glass is clear. */
    ctx.fillStyle = dot;
    const lit = [];
    for (let gy = 2; gy < rows - 1; gy += 4) {
      const y = gy * CELL;
      ctx.globalAlpha = fadeAt(y) * 0.6;
      let i = gy * W + 2;
      for (let gx = 2; gx < W - 1; gx += 4, i += 4) {
        const x = gx * CELL;
        let e = cur[i];
        if (on) {
          const dx = x - lamp.x, dy = y - lamp.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < REACH * REACH) {
            const k = 1 - Math.sqrt(d2) / REACH;
            e += k * k * 0.5 * ptr.glow;
          }
        }
        if (e > 0.03) { lit.push(x, y, Math.min(1, e)); continue; }
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (let n = 0; n < lit.length; n += 3) {
      const e = lit[n + 2];
      ctx.fillStyle = `rgba(${hot}, ${((0.12 + 0.17 * e) * fadeAt(lit[n + 1])).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lit[n], lit[n + 1], 1.7 - 0.5 * Math.min(1, e * 3) + 1.3 * e, 0, TAU);
      ctx.fill();
    }
  }

  /* ── Both ── */

  function paint() {
    if (!w) return;
    if (scene === "frost") drawFrost();
    else drawWater();
  }
  function tick(now) {
    frame = 0;
    const gap = Math.min(64, now - last);
    last = now;
    /* The light under the pointer glides after it, and fades in and out. */
    const beats = gap / 16.7;
    const ease = (k) => 1 - Math.pow(1 - k, beats);
    ptr.glow += (ptr.want - ptr.glow) * ease(0.09);
    lamp.x += (ptr.x - lamp.x) * ease(0.2);
    lamp.y += (ptr.y - lamp.y) * ease(0.2);
    let moving = Math.abs(ptr.want - ptr.glow) > 0.004 ||
      (ptr.glow > 0.004 && (Math.abs(ptr.x - lamp.x) > 0.4 || Math.abs(ptr.y - lamp.y) > 0.4));
    if (scene === "water") {
      owed += gap;
      let done = 0;
      while (owed >= 16 && done < 3) { step(); owed -= 16; done++; }
      if (done === 3) owed = 0;
    } else if (swell) refrost(beats);
    if (swell > CALM) moving = true;
    else if (swell) { cur.fill(0); prev.fill(0); swell = 0; }
    paint();
    if (moving) frame = requestAnimationFrame(tick);
  }

  /* The theme's own colours, read from the stylesheet. */
  function readTheme() {
    const cs = getComputedStyle(root);
    scene = frosted() ? "frost" : "water";
    dot = cs.getPropertyValue("--dot").trim() || (scene === "frost" ? "rgba(12, 22, 44, .14)" : "rgba(255, 255, 255, .15)");
    hot = cs.getPropertyValue("--ripple").trim() || (scene === "frost" ? "44, 91, 220" : "109, 155, 255");
    hot2 = cs.getPropertyValue("--ripple-2").trim() || (scene === "frost" ? "10, 143, 121" : "78, 225, 193");
    if (sheenImg) tint();
  }
  /* The picture of the grid takes the theme's colour (blue for the lit side of a wave, green for a rubbed path);
     only how strongly each point shows changes after this. */
  function tint() {
    const rgb = (scene === "frost" ? hot2 : hot).split(",").map(Number);
    const data = sheenImg.data;
    for (let o = 0; o < data.length; o += 4) {
      data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = 0;
    }
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    /* The canvas fills the window, so its own size is the window's, also when the window settles late. */
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = Math.ceil(w / CELL) + 3, r = Math.ceil(h / CELL) + 3;
    if (c !== cols || r !== rows) {
      cols = c;
      rows = r;
      cur = new Float32Array(cols * rows);
      prev = new Float32Array(cols * rows);
      /* Waves die down a little each moment, and quickly near the edges, so they don't bounce back. */
      hold = new Float32Array(cols * rows);
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const edge = Math.min(gx, gy, cols - 1 - gx, rows - 1 - gy);
          hold[gy * cols + gx] = edge < 8 ? 0.888 + 0.0094 * edge : 0.955;
        }
      }
      sheen = document.createElement("canvas");
      sheen.width = cols;
      sheen.height = rows;
      sheenCtx = sheen.getContext("2d");
      sheenImg = sheenCtx.createImageData(cols, rows);
      tint();
      swell = 0;
    }
    paint();
  }
  /* After the theme changes: the other scene, in the other colours. */
  function repaint() {
    readTheme();
    if (cur) { cur.fill(0); prev.fill(0); swell = 0; }
    ptr.glow = 0;
    ptr.want = ptr.seen ? 1 : 0;
    lamp.x = ptr.x;
    lamp.y = ptr.y;
    paint();
    if (ptr.want) wake();
  }

  function start() {
    canvas = document.createElement("canvas");
    ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.id = "backdrop";
    canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, document.body.firstChild);
    /* From here the dots are this script's, so the stylesheet puts its own still ones away. */
    root.classList.add("drawn");

    readTheme();
    makeGrain();
    resize();
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    /* The theme picker, or the device going light or dark, changes the word on the page. */
    new MutationObserver(repaint).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    if (deviceLight.addEventListener) deviceLight.addEventListener("change", repaint);
    if (lessMotion.matches) return;

    /* The pointer is at this place now. If it was already on the page, it came here through the water, or across
       the glass. */
    const here = (x, y, drawn) => {
      if (drawn && ptr.seen) (scene === "water" ? stir : rub)(ptr.x, ptr.y, x, y);
      if (ptr.glow < 0.02) { lamp.x = x; lamp.y = y; }
      ptr.want = 1;
      ptr.x = x;
      ptr.y = y;
      ptr.seen = true;
      wake();
    };
    window.addEventListener("pointermove", (e) => here(e.clientX, e.clientY, true), { passive: true });
    /* A finger set down lights the spot under it, with no move needed. */
    window.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") here(e.clientX, e.clientY, false);
    }, { passive: true });
    const gone = () => { ptr.seen = false; ptr.want = 0; wake(); };
    document.addEventListener("pointerleave", gone);
    window.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") gone(); }, { passive: true });
    window.addEventListener("pointercancel", gone, { passive: true });
    window.addEventListener("blur", gone);
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
