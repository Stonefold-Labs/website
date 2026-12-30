/* p3rk5 · the moving parts.
   Nothing here saves anything, sends anything to a server, or loads anything from another site.
   The same file runs on the apps' own sites (see Crossing). */
(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const systemLight = window.matchMedia('(prefers-color-scheme: light)');
  /* A mouse or trackpad, as against a finger on glass. */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  /* ── Light and dark ─────────────────────────────────────────────
     Follows the system. The theme command flips it for this visit only.
     The dark look is called Tide and the light one Frost. */
  const themeMeta = $('meta[name="theme-color"]');
  const currentTheme = () => root.dataset.theme || (systemLight.matches ? 'light' : 'dark');
  const lookName = () => (currentTheme() === 'light' ? 'frost' : 'tide');

  function paintTheme() {
    if (themeMeta) themeMeta.content = currentTheme() === 'light' ? '#f4f6f9' : '#090b0f';
    backdrop.repaint();
    pond.repaint();
    cover.repaint();  /* ice and lily pads are for the light look only */
  }
  function setTheme(name) {
    root.dataset.theme = name;
    paintTheme();
  }

  /* ── Crossing ───────────────────────────────────────────────────
     An app in SITES has a site of its own. Choosing it really goes there, from any of the sites, and
     choosing anything else there really goes on to where that belongs, while the page looks as if
     nothing happened. Every site serves this same page (on an app's site it is the Home, marked
     data-guest with the app's name). All the page shows is packed in the link's # part, which a
     browser never sends to a server, and the page over there draws itself from that. With no state,
     this page opens with the list of places, and so does the one there, with its app printed below it.

     To turn it all off, put false here: every app then shows in place, on p3rk5.com. To leave out one
     app's site, take its line out of SITES: that app then shows in place.

     Anyone can write a link, so nothing in the state is ever shown as it came. It holds command
     words and lines this script already knows, and numbers. Each is checked (see read), and a state
     that isn't right in every part is thrown away whole. Words of the visitor's own stay behind: an
     entry made of them reads "…" on the other side.

     The page is still in use until the other site answers. Whatever is done in that moment (another
     command, letters in the prompt) is packed again with the rest, and the other site asked again. */
  const CROSS = true;
  const crossing = (() => {
    const SITES = new Map([
      ['', 'https://p3rk5.com'],
      ['stonefold', 'https://stonefoldapp.com'],
      ['books', 'https://thebooksikeep.com'],
      ['sip', 'https://timetosip.com'],
    ]);
    /* The app whose site this is, or '' on p3rk5.com; and the same for where a place belongs. */
    const side = root.dataset.guest || '';
    const sideOf = (place) => (SITES.has(place) ? place : '');
    /* A page kept by the browser from before early.js was part of it can't take a crossing back, so it
       doesn't start one. */
    const on = CROSS && location.origin === SITES.get(side) && Boolean($('script[src$="early.js"]'));
    const LONGEST = 40000, MOST = 48;   /* letters in a state, and places printed in it */

    const encode = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const decode = (code) => new TextDecoder().decode(
      Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

    /* What the last page handed over (early.js took it out of the address), checked in every part
       and copied piece by piece. Null if there is nothing, or if anything in it is not as it should be. */
    function read() {
      const code = window.crossed;
      delete window.crossed;
      if (typeof code !== 'string' || code.length > LONGEST) return null;
      const no = () => { throw new Error('not a state this page made'); };
      const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : no());
      const list = (v, most, least = 0) => (Array.isArray(v) && v.length <= most && v.length >= least ? v : no());
      const nums = (v, most, least, lo, hi) => list(v, most, least).map((n) => num(n, lo, hi));
      const words = (v) => (typeof v === 'string' && known(v) ? v : no());
      const FAR = 20000, LONG = 1e6;
      const part = (v) => {
        const [kind, name, picture] = list(v, 3, 1);
        if (kind === 'help' || kind === 'ls' || kind === 'whoami') return [kind];
        if (kind === 'say' && Object.prototype.hasOwnProperty.call(SAID, name)) return [kind, name];
        if (kind === 'print' && PLACES.some(([place]) => place === name)) {
          return [kind, name, typeof picture === 'string' && /^picture-(books-|sip-)?(mac|iphone)-[a-z\d]{1,12}$/.test(picture) ? picture : ''];
        }
        return no();
      };
      try {
        const s = JSON.parse(decode(code));
        /* No page is this long by hand, and one made to be would stall a phone. */
        if (list(s.log, 40).flatMap((n) => n[1]).filter((n) => n[0] === 'print').length > MOST) no();
        return {
          at: num(s.at, 0, 1e14),
          run: list(s.run, 8, 1).map((v) => (v === '' ? '' : words(v))),
          begun: typeof s.begun === 'string' && begins(s.begun) ? s.begun : no(),
          once: s.once === 1,
          intro: s.intro === 1,
          focus: s.focus === 1,
          top: num(s.top, -LONG, LONG),
          keys: num(s.keys, 0, FAR),
          log: list(s.log, 40).map((n) => {
            const [said, parts] = list(n, 2, 2);
            /* The longest is projects, which prints every app: no more parts than there are places. */
            return [said === '' ? '' : words(said), list(parts, PLACES.length).map(part)];
          }),
          past: list(s.past, 30).map(words),
          beats: nums(s.beats, 100, 0, -1, 1e9),
          ptr: nums(s.ptr, 6, 6, -FAR, FAR),
          koi: s.koi === null ? null : {
            time: num(s.koi.time, 0, LONG),
            /* where it is, which way it faces, its turn and speed, its wave; then the path it swam */
            fish: list(s.koi.fish, 3, 3).map((f) => nums(f, 96, 10, -LONG, LONG)),
            pellets: list(s.koi.pellets, 12).map((n) => nums(n, 3, 3, -FAR, FAR)),
            ripples: list(s.koi.ripples, 40).map((n) => nums(n, 3, 3, -FAR, FAR)),
          },
          cover: s.cover === null ? null
            : [['ice', 'lily'].includes(list(s.cover, 2, 2)[0]) ? s.cover[0] : no(), num(s.cover[1], 0, LONG)],
        };
      } catch (err) { return null; }
    }
    /* How long the last page went on moving after it had packed: until the browser had this page's
       first byte. From then on it stands still on the screen until this one is drawn, so this one
       goes on from there. (Going on from now instead made the koi jump by as much as they had missed.) */
    function since(at) {
      if (lessMotion.matches) return 0;
      const nav = performance.getEntriesByType('navigation')[0];
      const froze = performance.timeOrigin + (nav ? nav.responseStart : 0);
      return Math.max(0, Math.min(5, (froze - at) / 1000));
    }

    /* Whether a place leads to another site. Null is for words that leave the address as it is.
       With no network, everything stays here. */
    const leads = (place) => on && place != null && sideOf(place) !== side && navigator.onLine !== false;
    let going = false;
    /* Go where a place belongs. It leaves no step for the Back button, as no command here ever has: Back leaves the
       page as if there were one address. With no place, ask for this site's own page instead: the way
       to call off a load that is under way, as Safari lets nothing else stop one to another site.
       (The "?" makes it a load, not a jump within the page. early.js takes it out again.) */
    function go(state, pictures, place = null) {
      const url = SITES.get(place === null ? side : sideOf(place)) + (place === null ? '/?' : '/') + '#p1=' + (root.dataset.theme || 'auto') + '=' +
        pictures.join('.') + '=' + encode(JSON.stringify({ ...state, at: Date.now() }));
      going = true;
      location.replace(url);
    }
    /* Whether a load is under way that can still be called off by another. */
    const leaving = () => going && navigator.onLine !== false;
    function stay() {
      if (going) window.stop();
      going = false;
    }
    /* A place's address, for a link opened in a new tab: on an app's site only "/" is its own. */
    const home = (name) => (!side ? '#' + name : name === side ? '/' : SITES.get('') + '/#' + name);
    return { side, most: MOST, home, read, since, leads, leaving, go, stay };
  })();
  const round = (v, k = 100) => Math.round(v * k) / k;

  /* ── The background ─────────────────────────────────────────────
     A field of faint dots in both looks. Nothing moves until the visitor does.
     Dark (Tide): the dots lie on still water. The pointer rests on it like a fingertip: the dots
     around it part and light up, and moving it sends soft waves out that sway the dots they pass.
     Only the pointer does this. Nothing drops in, and typing leaves the water alone.
     Light (Frost): the dots lie blurred behind frosted glass. The pointer rubs the glass clear:
     the dots under it sharpen and take colour, and the path it took frosts over again behind it.
     For anyone who asks for less motion, it is the dots alone. */
  const backdrop = (() => {
    const canvas = $('#grid');
    const ctx = canvas.getContext('2d');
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

    let w = 0, h = 0, dpr = 1, scene = 'water';
    let dot = '', hot = '', hot2 = '';
    let cols = 0, rows = 0;
    /* One grid of numbers serves both looks. On water it is the height of each point, now and a
       moment ago, and how fast each point dies down. On frost it is how clear the glass is there. */
    let cur = null, prev = null, hold = null;
    let sheen = null, sheenCtx = null, sheenImg = null;   /* the grid as a picture, drawn small and stretched to fit */
    let grain = null;                              /* the frost on the glass */
    let frame = 0, last = 0, owed = 0, swell = 0;
    const ptr = { x: -999, y: -999, seen: false, glow: 0, want: 0 };
    const lamp = { x: -999, y: -999 };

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
    /* The pointer drawn through the water from one place to the next. A slow pointer barely
       disturbs it; a quick one leaves a wake. */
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

      /* The dots. One on flat water is plain. One on a wave sways with the slope and lights up.
         Those around the pointer part from it and light up, the nearest the most. */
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
      const tile = document.createElement('canvas');
      tile.width = tile.height = size;
      const tctx = tile.getContext('2d');
      const img = tctx.createImageData(size, size);
      /* The same specks on both sides of a crossing. */
      let roll = 20261226;
      const random = () => {
        roll = (roll + 0x6D2B79F5) | 0;
        let t = Math.imul(roll ^ (roll >>> 15), 1 | roll);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      for (let i = 0; i < size * size; i++) {
        const o = i * 4;
        if (random() < 0.5) {            /* a speck of ice */
          img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
          img.data[o + 3] = random() * 90;
        } else {                              /* a speck of shadow */
          img.data[o] = 40; img.data[o + 1] = 60; img.data[o + 2] = 100;
          img.data[o + 3] = random() * 15;
        }
      }
      tctx.putImageData(img, 0, 0);
      grain = ctx.createPattern(tile, 'repeat');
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
      if (scene === 'frost') drawFrost();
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
      if (scene === 'water') {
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

    function readTheme() {
      const cs = getComputedStyle(root);
      dot = cs.getPropertyValue('--dot').trim() || 'rgba(255, 255, 255, .15)';
      hot = cs.getPropertyValue('--ripple').trim() || '109, 155, 255';
      hot2 = cs.getPropertyValue('--ripple-2').trim() || '78, 225, 193';
      scene = currentTheme() === 'light' ? 'frost' : 'water';
      if (sheenImg) tint();
    }
    /* The picture of the grid takes the theme's colour (blue for the lit side of a wave, green for
       a rubbed path); only how strongly each point shows changes after this. */
    function tint() {
      const rgb = (scene === 'frost' ? hot2 : hot).split(',').map(Number);
      const data = sheenImg.data;
      for (let o = 0; o < data.length; o += 4) {
        data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = 0;
      }
    }
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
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
        sheen = document.createElement('canvas');
        sheen.width = cols;
        sheen.height = rows;
        sheenCtx = sheen.getContext('2d');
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
    /* "from" is where the pointer and its light were, after a crossing. */
    function start(from) {
      readTheme();
      makeGrain();
      if (from && !lessMotion.matches) {
        const [x, y, lx, ly, glow, seen] = from;
        Object.assign(ptr, { x, y, glow: Math.max(0, Math.min(1, glow)), seen: Boolean(seen), want: seen ? 1 : 0 });
        Object.assign(lamp, { x: lx, y: ly });
      }
      resize();
      window.addEventListener('resize', resize);
      if (lessMotion.matches) return;
      if (ptr.glow > 0.004) wake();

      /* The pointer is at this place now. If it was already on the page, it came here through
         the water, or across the glass. */
      const here = (x, y, drawn) => {
        if (drawn && ptr.seen) (scene === 'water' ? stir : rub)(ptr.x, ptr.y, x, y);
        if (ptr.glow < 0.02) { lamp.x = x; lamp.y = y; }
        ptr.want = 1;
        ptr.x = x;
        ptr.y = y;
        ptr.seen = true;
        wake();
      };
      window.addEventListener('pointermove', (e) => here(e.clientX, e.clientY, true), { passive: true });
      /* A finger set down lights the spot under it, with no move needed. */
      window.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse') here(e.clientX, e.clientY, false);
      }, { passive: true });
      const gone = () => { ptr.seen = false; ptr.want = 0; wake(); };
      document.addEventListener('pointerleave', gone);
      window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') gone(); }, { passive: true });
      window.addEventListener('pointercancel', gone, { passive: true });
      window.addEventListener('blur', gone);
    }

    const pack = () => [ptr.x, ptr.y, lamp.x, lamp.y, ptr.glow, ptr.seen ? 1 : 0].map((v) => round(v, 1000));
    return { start, repaint, pack };
  })();

  /* ── The koi ────────────────────────────────────────────────────
     Three koi swim behind the page from the start. Typing koi sends them off, and typing it again
     calls them back. They are drawn the way Stonefold's sheep are: a white body with a pale edge,
     the page's blue for patches and fins, and one green circle each. A body lies along the path its
     nose has just swum, with a wave running down it that grows toward the tail.
     They get a layer of their own between the dots and the words. It is taken away when they are
     sent off, and nothing draws while the tab is out of sight. Nothing about them is kept: sent
     off, they are back at the next visit.
     For anyone who asks for less motion they are not there unless asked for, and then hold still. */
  const pond = (() => {
    const TAU = Math.PI * 2;
    const LEN = 72, WMAX = 13.5;    /* a body's length and half its width, in the koi's own units */
    const N = 36;                   /* the joints along its backbone */
    /* Screen points to one of those units, in a wide window and on a phone: a koi is about 125
       points from nose to tail in the one and about 95 in the other. */
    const BIG = 1.2, SMALL = 0.9;
    const BANK = 95;                /* how near an edge a koi comes before it turns back */
    /* A pellet lands no nearer an edge than this. Any nearer and a koi, which can't turn on the
       spot, has no room to come round to it and noses along the edge instead. */
    const SHORE = 60;
    const STALE = 120;              /* seconds until a pellet nobody ate is gone */
    const TS = [0, 0.015, 0.05, 0.11, 0.19, 0.27, 0.4, 0.55, 0.7, 0.85, 1];
    const TAIL = 'M-5 -3C4 -5 14 -10 24 -15C30 -18 35 -14 32 -9C30 -5 26 -2 23 0' +
                 'C26 2 30 5 32 9C35 14 30 18 24 15C14 10 4 5 -5 3Z';
    /* marks: [how far along the body, side from -1 to 1, rx, ry, colour] */
    const SPECS = [
      { body: 'wool', fins: 'blue', eye: 'wool', barbel: 'blue', dorsal: false,
        marks: [[0.1, 0, 10, 11, 'blue'], [0.48, -0.5, 11, 8, 'blue'], [0.8, 0.5, 7, 5, 'blue'], [0.3, 0.55, 5, 5, 'mint']] },
      { body: 'wool', fins: 'blue', eye: 'blue', barbel: 'blue', dorsal: true,
        marks: [[0.21, 0, 5.5, 5.5, 'mint']] },
      { body: 'blue', fins: 'wool', eye: 'wool', barbel: 'blue', dorsal: false,
        marks: [[0.42, 0.45, 11, 8, 'wool'], [0.74, -0.4, 7, 6, 'wool'], [0.2, -0.5, 5, 5, 'mint']] },
    ];
    /* Where each one starts, as a share of the window; the way it faces; what sets its wandering apart. */
    const STARTS = [[0.29, 0.31, 0.4, 1.3], [0.73, 0.4, 2.7, 4.1], [0.5, 0.74, -1.1, 7.7]];
    /* The colours, taken from the page's own (see readTheme). */
    const ink = { wool: '#ffffff', blue: '#6d9bff', mint: '#4ee1c1', edge: '#c5d7ff' };

    let canvas = null, ctx = null, tail = null;
    let W = 0, H = 0, scale = BIG, bank = BANK, shore = SHORE;   /* the window, in the koi's units */
    let fish = [], pellets = [], ripples = [];
    let lid = null;                 /* what lies on the pond, if anything (see under) */
    let time = 0, frame = 0, last = 0, leaving = 0;
    let sized = '', watch = null;   /* what the layer was last fitted to, and what watches its box */

    const within = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    function halfWidth(t) {
      const tm = 0.27, tail = 0.26;
      if (t < tm) {
        const u = (tm - t) / tm;
        return WMAX * Math.sqrt(Math.max(0, 1 - u * u));
      }
      const u = (t - tm) / (1 - tm);
      return WMAX * (1 - (1 - tail) * Math.pow(u, 1.2));
    }

    function makeFish(spec, x, y, a, seed) {
      const trail = [];
      for (let d = 2; d <= LEN + 40; d += 2) trail.push({ x: x - Math.cos(a) * d, y: y - Math.sin(a) * d });
      return { ...spec, x, y, a, seed, trail, turn: 0, speed: 28, phase: seed * 3, wag: 1, P: [], T: [] };
    }

    function turnTo(want, a) {
      let d = (want - a) % TAU;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      return d;
    }

    function steer(f, dt) {
      /* wander */
      let turn = (Math.sin(time * 0.37 + f.seed) + Math.sin(time * 0.19 + f.seed * 2.3)) * 0.38;
      let boost = 1;

      /* a pellet, if there is one */
      let best = null, bd = Infinity;
      for (const p of pellets) {
        const d = Math.hypot(p.x - f.x, p.y - f.y);
        if (p.age > 0.35 && d < bd) { bd = d; best = p; }
      }
      if (best) {
        turn = turnTo(Math.atan2(best.y - f.y, best.x - f.x), f.a) * 3.2;
        boost = 1.7;
        if (bd < 9) {
          best.eaten = true;
          ripples.push({ x: best.x, y: best.y, age: 0 });
        }
      } else {
        /* keep a little room from the others */
        for (const g of fish) {
          if (g === f) continue;
          for (const back of [0, 36]) {
            const mx = g.x - Math.cos(g.a) * back, my = g.y - Math.sin(g.a) * back;
            const d = Math.hypot(f.x - mx, f.y - my);
            if (d < 80 && d > 0.01) turn += turnTo(Math.atan2(f.y - my, f.x - mx), f.a) * (80 - d) / 80 * 1.4;
          }
        }
      }

      /* the banks: the edges of the window */
      const m = bank;
      let wx = 0, wy = 0;
      if (f.x < m) wx += (m - f.x) / m;
      if (f.x > W - m) wx -= (f.x - (W - m)) / m;
      if (f.y < m) wy += (m - f.y) / m;
      if (f.y > H - m) wy -= (f.y - (H - m)) / m;
      if (wx || wy) {
        const want = Math.atan2(Math.sin(f.a) + wy * 2.5, Math.cos(f.a) + wx * 2.5 + 0.001);
        turn += turnTo(want, f.a) * (best ? 1.2 : 3);
      }

      /* no tighter than a gentle curve, so the body never folds up; a little tighter right at a bank */
      const most = f.speed / (Math.hypot(wx, wy) > 0.55 ? 27 : 40);
      turn = within(turn, -most, most);
      f.turn += (turn - f.turn) * Math.min(1, dt * 4);
      const cruise = (27 + 7 * Math.sin(time * 0.23 + f.seed * 1.7)) * boost;
      f.speed += (cruise - f.speed) * Math.min(1, dt * 2);

      /* It never leaves the window. If the window has just shrunk and left it outside, it may come
         back in but go no further out. */
      f.a += f.turn * dt;
      f.x = within(f.x + Math.cos(f.a) * f.speed * dt, Math.min(12, f.x), Math.max(W - 12, f.x));
      f.y = within(f.y + Math.sin(f.a) * f.speed * dt, Math.min(12, f.y), Math.max(H - 12, f.y));
      f.phase += dt * (3.2 + f.speed * 0.11);

      const head = f.trail[0];
      if (Math.hypot(f.x - head.x, f.y - head.y) >= 2) {
        f.trail.unshift({ x: f.x, y: f.y });
        if (f.trail.length > 70) f.trail.pop();
      }
    }

    /* Where the backbone is now: N + 1 points from the nose to the tail, and the way each one faces. */
    function bend(f) {
      const step = LEN / N;
      const P = [[f.x, f.y]];
      let cx = f.x, cy = f.y, k = 0;
      for (let i = 1; i <= N; i++) {
        let left = step;
        while (k < f.trail.length) {
          const q = f.trail[k];
          const dx = q.x - cx, dy = q.y - cy, d = Math.hypot(dx, dy);
          if (d >= left) { cx += dx / d * left; cy += dy / d * left; left = 0; break; }
          left -= d; cx = q.x; cy = q.y; k++;
        }
        if (left > 0) { cx -= Math.cos(f.a) * left; cy -= Math.sin(f.a) * left; }
        P.push([cx, cy]);
      }
      const facing = (pts) => pts.map((p, i) => {
        const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, N)];
        const dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy) || 1;
        return [dx / d, dy / d];
      });
      const T0 = facing(P);
      const wag = 0.75 + f.speed / 120;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const amp = (1.1 + 6.4 * Math.pow(t, 1.6)) * wag * Math.sin(f.phase - TAU * 0.9 * t);
        P[i] = [P[i][0] - T0[i][1] * amp, P[i][1] + T0[i][0] * amp];
      }
      f.P = P;
      f.T = facing(P);
      f.wag = wag;
    }

    function tick(dt) {
      time += dt;
      for (const p of pellets) p.age += dt;
      for (const r of ripples) r.age += dt;
      for (const f of fish) steer(f, dt);
      pellets = pellets.filter((p) => !p.eaten && p.age < STALE);
      ripples = ripples.filter((r) => r.age < 0.9);
    }

    function smooth(path, pts, closed) {
      const k = pts.length;
      path.moveTo(pts[0][0], pts[0][1]);
      const at = (i) => (closed ? pts[(i + k) % k] : pts[within(i, 0, k - 1)]);
      for (let i = 0; i < (closed ? k : k - 1); i++) {
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
        path.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
                           p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
      }
      if (closed) path.closePath();
    }

    function drawFish(f) {
      bend(f);
      const spot = (t) => {
        const s = Math.min(t * N, N - 1e-6), i = Math.floor(s), u = s - i;
        const p = [f.P[i][0] + (f.P[i + 1][0] - f.P[i][0]) * u, f.P[i][1] + (f.P[i + 1][1] - f.P[i][1]) * u];
        let fx = f.T[i][0] + (f.T[i + 1][0] - f.T[i][0]) * u, fy = f.T[i][1] + (f.T[i + 1][1] - f.T[i][1]) * u;
        const d = Math.hypot(fx, fy) || 1;
        fx /= d; fy /= d;
        return { p, fx, fy, nx: -fy, ny: fx };
      };
      const off = (t, side, back = 0) => {
        const q = spot(t);
        return [q.p[0] + q.nx * side - q.fx * back, q.p[1] + q.ny * side - q.fy * back];
      };
      /* Anything white gets the pale edge, so it shows on a light page too. */
      const edged = (colour) => {
        ctx.fillStyle = ink[colour];
        ctx.strokeStyle = ink.edge;
        ctx.lineWidth = 1.5;
        return colour === 'wool';
      };

      /* the tail, behind the body */
      const end = spot(1);
      const swish = 0.28 * f.wag * Math.cos(f.phase - TAU * 0.9);
      ctx.save();
      ctx.translate(end.p[0], end.p[1]);
      ctx.rotate(Math.atan2(-end.fy, -end.fx) - swish);
      ctx.scale(0.9, 0.9);
      const finEdge = edged(f.fins);
      ctx.fill(tail);
      if (finEdge) ctx.stroke(tail);
      ctx.restore();

      /* the fins: the sheep's ear, twice over */
      for (const [t, reach, back, rx, ry, sweep] of [[0.3, 5.5, 4, 11, 5.5, 38], [0.64, 2.5, 2, 6.5, 3.2, 50]]) {
        for (const s of [1, -1]) {
          const c = off(t, s * (halfWidth(t) + reach), back);
          const q = spot(t);
          const a = sweep * Math.PI / 180 + 0.16 * Math.sin(f.phase * 0.5 + (s > 0 ? 0 : Math.PI));
          const dx = q.nx * s * Math.cos(a) - q.fx * Math.sin(a), dy = q.ny * s * Math.cos(a) - q.fy * Math.sin(a);
          ctx.beginPath();
          ctx.ellipse(c[0], c[1], rx, ry, Math.atan2(dy, dx), 0, TAU);
          edged(f.fins);
          ctx.fill();
          if (finEdge) ctx.stroke();
        }
      }

      /* whiskers */
      ctx.strokeStyle = ink[f.barbel];
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const s of [1, -1]) {
        const a = off(0.012, s * 3), c = off(0, s * 4, -4), b = off(0, s * 7.5, -6);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
        ctx.stroke();
      }

      /* the body */
      const outline = TS.map((t) => off(t, halfWidth(t)))
        .concat(TS.slice(1).reverse().map((t) => off(t, -halfWidth(t))));
      const body = new Path2D();
      smooth(body, outline, true);
      const bodyEdge = edged(f.body);
      ctx.fill(body);
      if (bodyEdge) ctx.stroke(body);

      /* its marks, kept inside the body */
      ctx.save();
      ctx.clip(body);
      for (const [t, side, rx, ry, colour] of f.marks) {
        const c = off(t, side * halfWidth(t));
        const q = spot(t);
        ctx.beginPath();
        ctx.ellipse(c[0], c[1], rx, ry, Math.atan2(q.fy, q.fx), 0, TAU);
        ctx.fillStyle = ink[colour];
        ctx.fill();
      }
      ctx.restore();

      if (f.dorsal) {
        const line = new Path2D();
        smooth(line, [0.36, 0.45, 0.54, 0.63, 0.72].map((t) => off(t, 0)), false);
        ctx.strokeStyle = ink[f.fins];
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.stroke(line);
      }

      ctx.fillStyle = ink[f.eye];
      for (const s of [1, -1]) {
        const c = off(0.1, s * halfWidth(0.1) * 0.62);
        ctx.beginPath();
        ctx.arc(c[0], c[1], 2, 0, TAU);
        ctx.fill();
      }
    }

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      /* a pellet, and the ring where one landed or was eaten */
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ink.mint;
      for (const r of ripples) {
        const u = r.age / 0.9;
        ctx.globalAlpha = 0.7 * (1 - u);
        ctx.beginPath();
        ctx.arc(r.x, r.y, 4 + 24 * u, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = ink.mint;
      for (const p of pellets) {
        ctx.globalAlpha = Math.min(1, (STALE - p.age) / 2);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5 * Math.min(1, p.age * 6 + 0.3), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const f of fish) drawFish(f);
      if (lid) lid(ctx, fish, scale);
    }

    /* The page's blue and green, whichever look is on. */
    function readTheme() {
      const cs = getComputedStyle(root);
      const read = (name, or) => {
        ctx.fillStyle = or;
        ctx.fillStyle = cs.getPropertyValue(name).trim();   /* the canvas hands a colour back as #rrggbb */
        return /^#[0-9a-f]{6}$/.test(ctx.fillStyle) ? ctx.fillStyle : or;
      };
      ink.blue = read('--accent', '#6d9bff');
      ink.mint = read('--accent-2', '#4ee1c1');
      /* The pale edge: 40% of the blue in white, as round the sheep's wool. */
      ink.edge = '#' + [1, 3, 5].map((i) => {
        const v = parseInt(ink.blue.slice(i, i + 2), 16);
        return Math.round(255 - (255 - v) * 0.4).toString(16).padStart(2, '0');
      }).join('');
    }

    /* The pond is the window. A koi stays one size whatever the window's: smaller on a phone. */
    function fit() {
      if (!canvas) return;
      /* On a first visit Safari runs this before the stylesheet has arrived, and the layer has no
         place of its own yet. Until it has, go by the window, as the dots do. */
      const placed = getComputedStyle(canvas).position === 'fixed';
      const w = (placed && canvas.clientWidth) || window.innerWidth;
      const h = (placed && canvas.clientHeight) || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const now = w + ' ' + h + ' ' + dpr;
      if (now === sized) return;
      sized = now;
      scale = w < 700 || h < 500 ? SMALL : BIG;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      W = w / scale;
      H = h / scale;
      bank = Math.min(BANK, Math.min(W, H) * 0.3);
      shore = Math.min(SHORE, Math.min(W, H) / 4);
      /* A koi left far outside a window that has just shrunk is set back inside, body and all.
         One left just outside swims back by itself. */
      for (const f of fish) {
        const dx = f.x > W - 12 + bank ? W - 12 - f.x : 0, dy = f.y > H - 12 + bank ? H - 12 - f.y : 0;
        if (!dx && !dy) continue;
        f.x += dx;
        f.y += dy;
        for (const q of f.trail) { q.x += dx; q.y += dy; }
      }
      for (const p of pellets) {
        p.x = within(p.x, shore, W - shore);
        p.y = within(p.y, shore, H - shore);
      }
      draw();
    }

    function loop(ms) {
      frame = requestAnimationFrame(loop);
      const now = ms / 1000;
      /* About sixty frames a second is plenty, on a screen that could show twice that. */
      if (last && now - last < 0.014) return;
      const dt = Math.min(0.05, last ? now - last : 0.016);
      last = now;
      tick(dt);
      draw();
    }
    /* Swim while there is someone to see it, and they haven't asked for less motion. */
    function swim() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!canvas || document.hidden || lessMotion.matches) return;
      last = 0;
      frame = requestAnimationFrame(loop);
    }

    /* All the koi are at this moment: where, which way, how fast, and the path each has just swum. */
    function pack() {
      if (!here()) return null;
      return {
        time: round(time, 1000),
        fish: fish.map((f) => [f.x, f.y, f.a, f.turn, f.speed, f.phase].map((v) => round(v, 1000))
          .concat(f.trail.slice(0, 45).flatMap((q) => [round(q.x, 10), round(q.y, 10)]))),
        pellets: pellets.map((p) => [round(p.x), round(p.y), round(p.age)]),
        ripples: ripples.map((r) => [round(r.x), round(r.y), round(r.age)]),
      };
    }
    /* Take that back, and swim on for as long as the crossing took. */
    function unpack(from, seconds) {
      time = from.time;
      fish = SPECS.map((spec, i) => {
        const [x, y, a, turn, speed, phase, ...path] = from.fish[i];
        const f = makeFish(spec, within(x, -60, W + 60), within(y, -60, H + 60), a, STARTS[i][3]);
        const trail = [];
        for (let k = 0; k + 1 < path.length; k += 2) trail.push({ x: path[k], y: path[k + 1] });
        return Object.assign(f, { turn, speed: within(speed, 0, 80), phase, trail });
      });
      pellets = from.pellets.map(([x, y, age]) => ({ x: within(x, shore, W - shore), y: within(y, shore, H - shore), age: Math.max(0, age) }));
      ripples = from.ripples.map(([x, y, age]) => ({ x, y, age: Math.max(0, age) }));
      for (let left = seconds; left > 0.001; left -= 1 / 60) tick(Math.min(left, 1 / 60));
    }

    /* "from" and "seconds" are what pack made and how long ago, after a crossing. */
    function arrive(from, seconds) {
      if (leaving) {              /* called back while on their way out */
        clearTimeout(leaving);
        leaving = 0;
      }
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.id = 'koi';
        canvas.setAttribute('aria-hidden', 'true');
        ctx = canvas.getContext('2d');
        tail = tail || new Path2D(TAIL);
        $('#grid').after(canvas);
        readTheme();
        sized = '';
        fit();
        if (from) unpack(from, seconds);
        else {
          time = Math.random() * 600;
          fish = SPECS.map((spec, i) => {
            const [x, y, a, seed] = STARTS[i];
            return makeFish(spec, x * W, y * H, a, seed);
          });
          for (let i = 0; i < 240; i++) tick(1 / 30);   /* start mid-swim, not in three straight lines */
        }
        draw();
        window.addEventListener('resize', fit);
        /* The layer's own box can change with no word from the window: the stylesheet arriving
           after this has run, for one. So it is watched, and the colours are read again once the
           page has loaded. */
        if (window.ResizeObserver) {
          watch = new ResizeObserver(fit);
          watch.observe(canvas);
        }
        if (document.readyState !== 'complete') window.addEventListener('load', settle, { once: true });
        document.addEventListener('visibilitychange', swim);
        lessMotion.addEventListener('change', swim);
        if (from) canvas.style.transition = 'none';   /* they were here already: no fade */
        else void canvas.offsetWidth;    /* so they fade in from nothing */
      }
      canvas.classList.add('in');
      if (from) { void canvas.offsetWidth; canvas.style.transition = ''; }
      swim();
    }
    /* They fade out, and then their layer is taken away. */
    function leave() {
      if (!canvas || leaving) return;
      canvas.classList.remove('in');
      leaving = setTimeout(() => {
        leaving = 0;
        window.removeEventListener('resize', fit);
        window.removeEventListener('load', settle);
        if (watch) watch.disconnect();
        watch = null;
        document.removeEventListener('visibilitychange', swim);
        lessMotion.removeEventListener('change', swim);
        canvas.remove();
        canvas = ctx = null;
        swim();
        fish = [];
        pellets = [];
        ripples = [];
      }, lessMotion.matches ? 0 : 700);
    }
    const here = () => Boolean(canvas) && !leaving;

    /* Where a pellet dropped at this place in the window would land: never right at the bank. */
    function landing(x, y) {
      if (!here()) return { x, y };
      return { x: within(x / scale, shore, W - shore) * scale, y: within(y / scale, shore, H - shore) * scale };
    }
    /* A pellet dropped at this place in the window. All three race for it. Says where it landed. */
    function feed(x, y) {
      if (!here() || lessMotion.matches) return;
      const spot = landing(x, y);
      const at = { x: spot.x / scale, y: spot.y / scale, age: 0 };
      if (pellets.length < 12) pellets.push(at);
      ripples.push({ x: at.x, y: at.y, age: 0 });
      return spot;
    }
    /* After the theme changes: the same koi in the other colours. */
    function repaint() {
      if (!canvas) return;
      readTheme();
      draw();
    }
    /* Once the page has loaded: the layer's true size and the theme's true colours. */
    function settle() {
      fit();
      repaint();
    }

    /* Something lying on the pond (ice, lily pads: see cover) gets the last word on every frame:
       it is handed the layer once the koi are drawn, to hide the koi it covers. */
    function under(cover) {
      lid = cover;
      draw();
    }

    return { arrive, leave, here, landing, feed, repaint, under, pack };
  })();

  /* ── Letters that decode themselves ─────────────────────────── */
  const GLYPHS = '01<>/\\[]{}#$%&*+=_';
  function scramble(el, ms = 800) {
    if (lessMotion.matches || el.dataset.busy) return;
    const final = el.dataset.text || (el.dataset.text = el.textContent);
    /* The word in an app's headline keeps its own letters: the characters
       are drawn over it by styles.css (.hl), from what is put in "shown". */
    const over = el.classList.contains('hl');
    const put = (text) => { if (over) el.dataset.shown = text; else el.textContent = text; };
    el.dataset.busy = '1';
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ms);
      const shown = Math.floor(p * final.length);
      let out = '';
      for (let i = 0; i < final.length; i++) {
        const c = final[i];
        out += i < shown || c === ' ' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      put(out);
      if (p < 1) requestAnimationFrame(step);
      else { put(final); delete el.dataset.busy; }
    };
    /* The first characters are in place before the word is painted. */
    step(t0);
  }
  function decodes(el, quiet) {
    /* Not the places that wait unseen in "shelf": a copy printed from one that was still
       unscrambling would stay scrambled. */
    $$('[data-scramble], .sf .hl', el).filter((n) => !n.closest('#shelf')).forEach((n) => {
      if (!quiet) scramble(n, 1100);
      n.addEventListener('pointerenter', () => scramble(n, 600));
    });
  }

  /* ── On the pond ────────────────────────────────────────────────
     Two things a visitor can lay on the pond in the light look (Frost), one at a time, by typing
     its name. Neither is in help or on a key: a visitor finds them or doesn't.
     ice: thin ice grows in from the right and bottom edges of the window and comes to rest clear
     of the first words. A koi under it is a soft shadow. A tap cracks a hole, which freezes over
     again.
     lily: lily pads and a few blossoms drift in loose groups to the right. A koi under a pad is
     out of sight. A tap on the water sends a ripple out that nudges the pads, and a tap on a pad
     dips it.
     Both lie on a layer of their own over the koi and under the words. They belong to the light
     look only: typed in the dark one they bring the light, and they step out whenever the page is
     dark. Typed again, or after home, they go; clear leaves them. The same ice and the same pads
     every time, and nothing about them is kept.
     For anyone who asks for less motion they come whole, hold still and answer no taps. */
  const cover = (() => {
    const TAU = Math.PI * 2;
    const WHITE = [255, 255, 255];
    const GROW = 10, MELT = 2.2;      /* seconds for the ice to come in, and to go */
    const BLOOM = 1.2, WILT = 0.8;    /* seconds for the pads to come, and to go */
    const HEAL = 20;                  /* seconds for a hole in the ice to freeze over */
    const RIPPLE = 1.7;               /* seconds a ripple lasts */
    const VEIL = 0.46;                /* how white the ice is over the page */
    /* A koi under the ice, before its own layer and the ice over it turn it down to a pale shadow. */
    const SHADE = 'rgb(17, 42, 96)';
    /* Where the ice comes to rest: a line from the top edge round to the left edge, as shares of
       the window. In a wide window, and on a phone. */
    const REST = [[0.66, -0.03], [0.63, 0.1], [0.665, 0.24], [0.64, 0.38], [0.6, 0.52], [0.55, 0.63],
      [0.47, 0.71], [0.36, 0.77], [0.24, 0.82], [0.12, 0.865], [-0.03, 0.89]];
    const REST_SMALL = [[0.86, -0.03], [0.81, 0.1], [0.86, 0.22], [0.8, 0.34], [0.72, 0.44], [0.58, 0.52],
      [0.4, 0.58], [0.22, 0.62], [0.08, 0.66], [-0.05, 0.68]];
    /* A hole's outline: eight unequal sides, as ice breaks. Degrees round, and how far out. */
    const BREAK = [[10, 1], [52, 0.92], [118, 1.05], [160, 0.85], [215, 1], [262, 0.95], [300, 0.8], [338, 1.08]];
    /* A koi's shadow is its own shape laid down this many times a few points apart, which blurs it. */
    const BLUR = [[0, 0]];
    for (let i = 0; i < 6; i++) {
      BLUR.push([Math.cos(i * TAU / 6) * 2.2, Math.sin(i * TAU / 6) * 2.2]);
      BLUR.push([Math.cos((i + 0.5) * TAU / 6) * 4.2, Math.sin((i + 0.5) * TAU / 6) * 4.2]);
    }

    let canvas = null, ctx = null;
    let wanted = '';                  /* what the visitor asked for: 'ice', 'lily' or nothing */
    let kind = '';                    /* what is on the pond now, coming or going */
    let at = 0, goal = 0;             /* how far in it is, from 0 to 1, and where it is headed */
    let w = 0, h = 0, deep = 0, dpr = 1, small = false;
    let frame = 0, last = 0, clock = 0;
    let blue = [44, 91, 220], teal = [10, 143, 121], page = '#f4f6f9';
    /* ice: the line it rests at and where each point of it set out from, its lines as a picture,
       the sheet as it is now, the holes, and the shape the koi are hidden by */
    let rim = [], from = [], needles = null, sheet = [], holes = [], lid = null, cracked = 0;
    const spares = [];                /* scraps of canvas for the koi's shadows */
    /* lily: the pads, the ripples, and the shapes the koi are hidden by */
    let pads = [], rings = [], shapes = [];
    /* The tallest the window has been at the width it has now, because a phone's window shrinks
       while its keyboard is up and as Safari's bars come and go, and the pond is laid out for the
       whole of it. */
    let seenW = window.innerWidth, seenH = window.innerHeight;
    window.addEventListener('resize', () => {
      if (window.innerWidth !== seenW) {
        seenW = window.innerWidth;
        seenH = window.innerHeight;
      } else seenH = Math.max(seenH, window.innerHeight);
    });

    function dice(seed) {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const unit = (v) => Math.max(0, Math.min(1, v));
    const smooth = (a, b, x) => { const t = unit((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
    const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${unit(a).toFixed(3)})`;
    /* Add a closed outline to a path. */
    const trace = (path, pts) => {
      pts.forEach((q, i) => (i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1])));
      path.closePath();
      return path;
    };
    /* Whether a point lies inside an outline. */
    const inside = (pts, x, y) => {
      let hit = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[i], b = pts[j];
        if ((a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) hit = !hit;
      }
      return hit;
    };

    function readTheme() {
      const cs = getComputedStyle(root);
      const three = (name, or) => {
        const p = cs.getPropertyValue(name).split(',').map(Number);
        return p.length === 3 && p.every(Number.isFinite) ? p : or;
      };
      blue = three('--ripple', blue);
      teal = three('--ripple-2', teal);
      page = cs.getPropertyValue('--bg').trim() || page;
    }

    /* ── Ice ── */

    function layIce() {
      const r = dice(7341);
      const guide = (small ? REST_SMALL : REST).map(([a, b]) => [a * w, b * h]);
      const along = (i, t) => {
        const p0 = guide[Math.max(i - 1, 0)], p1 = guide[i], p2 = guide[i + 1], p3 = guide[Math.min(i + 2, guide.length - 1)];
        return [0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t));
      };
      const line = [];
      for (let i = 0; i < guide.length - 1; i++) {
        const far = Math.hypot(guide[i + 1][0] - guide[i][0], guide[i + 1][1] - guide[i][1]);
        const n = Math.max(2, Math.round(far / 17));
        for (let s = 0; s < n; s++) line.push(along(i, s / n));
      }
      line.push(guide[guide.length - 1]);
      /* The line is ragged, as an edge of ice is. */
      const ph = [r() * TAU, r() * TAU];
      rim = line.map((p, i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
        const k = (10 * Math.sin(i * 0.19 + ph[0]) + 6 * Math.sin(i * 0.47 + ph[1]) + (r() - 0.5) * 9) * (small ? 0.6 : 1);
        return [p[0] - dy / d * k, p[1] + dx / d * k];
      });
      /* Each point of it sets out from the window's edge: the right edge for the top of the line,
         the bottom edge for the end of it. */
      from = rim.map((p, i) => {
        const k = smooth(0.36, 0.6, i / (rim.length - 1));
        return [p[0] + (w + 30 - p[0]) * (1 - k), p[1] + (deep + 30 - p[1]) * k];
      });

      /* The lines in the ice: long needles grown in from the edges, some feathered, fading toward
         their tips. Drawn once, and shown wherever the ice has got to. */
      needles = document.createElement('canvas');
      needles.width = canvas.width;
      needles.height = canvas.height;
      const nx = needles.getContext('2d');
      nx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nx.lineCap = 'round';
      const seg = (x0, y0, x1, y1) => { nx.beginPath(); nx.moveTo(x0, y0); nx.lineTo(x1, y1); nx.stroke(); };
      const needle = (x, y, ang, len, a0, feather) => {
        const col = mix(blue, teal, r() * 0.4);
        const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
        const fade = nx.createLinearGradient(x, y, ex, ey);
        fade.addColorStop(0, rgba(col, a0));
        fade.addColorStop(0.6, rgba(col, a0 * 0.7));
        fade.addColorStop(1, rgba(col, 0));
        nx.strokeStyle = fade;
        nx.lineWidth = 1;
        seg(x, y, ex, ey);
        if (!feather) return;
        let d = 14 + r() * 18, side = r() < 0.5 ? 1 : -1;
        while (d < len * 0.9) {
          const t = d / len;
          const bl = (8 + 0.2 * len * (1 - t)) * (0.5 + 0.7 * r());
          const bx = x + Math.cos(ang) * d, by = y + Math.sin(ang) * d, ba = ang + side * Math.PI / 3;
          nx.strokeStyle = rgba(col, a0 * 0.6 * (1 - 0.75 * t));
          nx.lineWidth = 0.8;
          seg(bx, by, bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
          side = -side;
          d += 9 + r() * 14;
        }
      };
      const reach = small ? 0.5 : 1;
      for (let y = -10; y < h + 10; y += 46 + r() * 48) {
        needle(w + 4, y, Math.PI + (r() - 0.5), (120 + r() * 250) * reach, 0.25, r() < 0.65);
      }
      for (let x = w * 0.05; x < w; x += 54 + r() * 58) {
        const far = (0.6 + 0.5 * (x / w)) * (small ? 0.7 : 1);
        needle(x, deep + 4, -Math.PI / 2 + (r() - 0.5) * 1.1, (110 + r() * 180) * far + deep - h, 0.25, r() < 0.65);
      }
      for (let x = w * 0.68; x < w; x += 62 + r() * 64) {
        needle(x, -4, Math.PI / 2 + (r() - 0.5), (80 + r() * 190) * reach, 0.24, r() < 0.6);
      }
      const lean = r() * TAU;
      for (let i = 0; i < (small ? 4 : 7); i++) {
        needle(w * (0.62 + 0.38 * r()), h * r(), lean + Math.floor(r() * 6) * Math.PI / 3 + (r() - 0.5) * 0.15,
          (70 + r() * 110) * (small ? 0.6 : 1), 0.15, r() < 0.4);
      }
      /* A hole the new sheet no longer covers is gone. */
      const whole = rim.concat([[-40, deep + 40], [w + 40, deep + 40], [w + 40, -40]]);
      holes = holes.filter((o) => inside(whole, o.x, o.y));
    }

    /* A hole: how far it has frozen over, how far it has sprung open, how much of it is still
       open water, and its outline at a size. */
    const mended = (o) => unit((o.age - 0.4) / HEAL);
    const sprung = (o) => 0.55 + 0.45 * (1 - Math.pow(1 - unit(o.age / 0.22), 2));
    const gape = (o) => 1 - Math.pow(mended(o), 1.4);
    const outline = (o, s) => o.pts.map((p) => [o.x + p[0] * s, o.y + p[1] * s]);

    /* Break a hole in the ice at this place. Says whether the ice broke. */
    function crack(x, y) {
      if (!inside(sheet, x, y)) return false;
      /* A tap on a hole opens it again. */
      const old = holes.find((o) => Math.hypot(o.x - x, o.y - y) < o.R * 1.15);
      if (old) {
        old.age = Math.min(old.age, 0.22);
        return true;
      }
      /* As big as there is room for, clear of the edge of the ice and of the other holes. */
      let room = small ? 44 : 62;
      for (let i = 0; i < rim.length; i++) room = Math.min(room, (Math.hypot(sheet[i][0] - x, sheet[i][1] - y) - 8) / 1.15);
      for (const o of holes) room = Math.min(room, Math.hypot(o.x - x, o.y - y) - o.R * 1.12 - 8);
      if (room < 16) return false;

      const r = dice((Math.round(x) * 73856093) ^ (Math.round(y) * 19349663) ^ (cracked++ * 83492791));
      const R = room * (0.88 + 0.12 * r());
      const spin = r() * TAU;
      const hole = { x, y, R, age: 0, cracks: [], barbs: [], rim: [], gap: [] };
      hole.pts = BREAK.map(([deg, far]) => {
        const a = spin + deg * Math.PI / 180;
        return [Math.cos(a) * R * far, Math.sin(a) * R * far, a];
      });
      /* Cracks run out from its corners, forking once, and stop at the edge of the ice. Each
         piece: its two ends, when it shows, how strongly, how wide. */
      const run = (px, py, ang, len, a0, depth, t0) => {
        let done = 0;
        while (done < len) {
          const step = 12 + r() * 20, a = ang + (r() - 0.5) * 0.9;
          const qx = px + Math.cos(a) * step, qy = py + Math.sin(a) * step;
          if (!inside(sheet, qx, qy) || holes.some((o) => Math.hypot(o.x - qx, o.y - qy) < o.R * 1.1)) return;
          const t = done / len;
          hole.cracks.push([px, py, qx, qy, t0 + t * (1 - t0), a0 * (1 - 0.8 * t), 1.15 - 0.5 * t]);
          if (depth < 1 && r() < 0.28) {
            run(qx, qy, ang + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.5), (len - done) * 0.55, a0 * (1 - 0.8 * t) * 0.8, depth + 1, t0 + t * (1 - t0));
          }
          px = qx;
          py = qy;
          done += step;
        }
      };
      hole.pts.forEach((v, i) => {
        if (i % 2 === 0 || r() < 0.25) run(x + v[0], y + v[1], v[2] + (r() - 0.5) * 0.4, (R / 62) * (60 + r() * 120), 0.42, 0, 0);
      });
      /* The short needles the new ice grows in from its edge: which side, how far along it, which
         way it leans, how long, how strong. */
      for (let i = 0; i < hole.pts.length; i++) {
        const a = hole.pts[i], b = hole.pts[(i + 1) % hole.pts.length], far = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 2 + r() * 8; d < far; d += 6 + r() * 13) {
          hole.barbs.push([i, d / far, (r() - 0.5) * 1.7, 3 + r() * r() * 15, 0.2 + 0.14 * r()]);
        }
      }
      holes.push(hole);
      /* No more than six at once: the oldest closes up early. */
      if (holes.length > 6) holes[0].age = Math.max(holes[0].age, 0.4 + HEAL * 0.85);
      return true;
    }

    function paintHole(o) {
      const healed = mended(o);
      const going = 1 - smooth(0.55, 1, healed);     /* its cracks and rim fade as it freezes over */
      const shown = unit(o.age / 0.3);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const c of o.cracks) {
        if (c[4] > shown) continue;
        ctx.strokeStyle = rgba(blue, c[5] * going);
        ctx.lineWidth = c[6];
        ctx.beginPath();
        ctx.moveTo(c[0], c[1]);
        ctx.lineTo(c[2], c[3]);
        ctx.stroke();
      }
      /* Where it broke: a light lip on the side of the old ice, and a blue line. */
      const broke = trace(new Path2D(), o.rim);
      const outside = new Path2D();
      outside.rect(-50, -50, w + 100, deep + 100);
      trace(outside, o.rim);
      ctx.save();
      ctx.clip(outside, 'evenodd');
      ctx.strokeStyle = rgba(WHITE, 0.95 * going);
      ctx.lineWidth = 6;
      ctx.stroke(broke);
      ctx.restore();
      ctx.strokeStyle = rgba(blue, 0.5 * going);
      ctx.lineWidth = 1.2;
      ctx.stroke(broke);
      /* The edge of the new ice, with short needles reaching into the open water. */
      const open = sprung(o) * gape(o);
      if (healed <= 0.01 || open < 0.06) return;
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = rgba(blue, 0.3);
      ctx.stroke(trace(new Path2D(), o.gap));
      for (const [i, d, lean, len, a] of o.barbs) {
        const p = o.gap[i], q = o.gap[(i + 1) % o.gap.length];
        const x = p[0] + (q[0] - p[0]) * d, y = p[1] + (q[1] - p[1]) * d;
        const ang = Math.atan2(o.y - y, o.x - x) + lean;
        const far = Math.min(len, o.R * open * 0.5);
        ctx.strokeStyle = rgba(blue, a);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * far, y + Math.sin(ang) * far);
        ctx.stroke();
      }
    }

    function paintIce() {
      /* Quick at first, then creeping. */
      const g = 1 - Math.pow(1 - at, 3);
      const line = rim.map((p, i) => [from[i][0] + (p[0] - from[i][0]) * g, from[i][1] + (p[1] - from[i][1]) * g]);
      sheet = line.concat([[-40, deep + 40], [w + 40, deep + 40], [w + 40, -40]]);
      const old = trace(new Path2D(), sheet);       /* the sheet, less the holes as they broke */
      const ice = trace(new Path2D(), sheet);       /* the sheet, less the water still open in them */
      for (const o of holes) {
        o.rim = outline(o, sprung(o));
        o.gap = outline(o, sprung(o) * gape(o));
        trace(old, o.rim);
        trace(ice, o.gap);
      }
      lid = ice;

      ctx.clearRect(0, 0, w, deep);
      /* The sheet: a touch whiter than the page, and bluer toward the window's edges. */
      ctx.save();
      ctx.clip(ice, 'evenodd');
      ctx.fillStyle = rgba(WHITE, VEIL);
      ctx.fillRect(0, 0, w, deep);
      let tint = ctx.createLinearGradient(0.5 * w, 0, w, 0);
      tint.addColorStop(0, rgba(blue, 0));
      tint.addColorStop(1, rgba(blue, 0.075));
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, deep);
      tint = ctx.createLinearGradient(0, 0.62 * h, 0, h);
      tint.addColorStop(0, rgba(blue, 0));
      tint.addColorStop(1, rgba(blue, 0.06));
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, deep);
      ctx.restore();
      /* Its lines. New ice in a hole has none at first, and they show as it thickens. */
      ctx.save();
      ctx.clip(old, 'evenodd');
      ctx.drawImage(needles, 0, 0, w, deep);
      ctx.restore();
      for (const o of holes) {
        const healed = mended(o);
        if (healed < 0.05) continue;
        const band = trace(trace(new Path2D(), o.rim), o.gap);
        ctx.save();
        ctx.clip(band, 'evenodd');
        ctx.globalAlpha = healed * healed;
        ctx.drawImage(needles, 0, 0, w, deep);
        ctx.restore();
      }
      /* The edge of the sheet: a light lip just inside it, and a fine blue line. */
      const edge = new Path2D();
      line.forEach((q, i) => (i ? edge.lineTo(q[0], q[1]) : edge.moveTo(q[0], q[1])));
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.save();
      ctx.clip(old, 'evenodd');
      ctx.strokeStyle = rgba(WHITE, 0.95);
      ctx.lineWidth = 5;
      ctx.stroke(edge);
      ctx.restore();
      ctx.strokeStyle = rgba(blue, 0.32);
      ctx.lineWidth = 1;
      ctx.stroke(edge);

      for (const o of holes) paintHole(o);
    }

    /* The pond's last word on each frame of the koi (see pond.under): under the ice a koi is taken
       out of its own layer and put back as a blurred shadow of itself. */
    function underIce(kx, fish, scale) {
      if (!lid || !fish.length) return;
      const k = kx.getTransform().a / scale;        /* the layer's dots to a screen point */
      const cw = kx.canvas.width, ch = kx.canvas.height;
      const m = 44 * scale * k;
      const cuts = [];
      kx.save();
      kx.setTransform(1, 0, 0, 1, 0, 0);
      fish.forEach((f, n) => {
        /* Only a koi that has some part under the sheet. */
        if (!f.P.some((p, i) => i % 6 === 0 && inside(sheet, p[0] * scale, p[1] * scale))) return;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of f.P) {
          x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]);
          x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
        }
        x0 = Math.max(0, Math.floor(x0 * scale * k - m));
        y0 = Math.max(0, Math.floor(y0 * scale * k - m));
        const bw = Math.min(cw, Math.ceil(x1 * scale * k + m)) - x0, bh = Math.min(ch, Math.ceil(y1 * scale * k + m)) - y0;
        if (bw <= 0 || bh <= 0) return;
        /* Its shape, cut out of the layer and filled with one colour. */
        const scrap = spares[n] || (spares[n] = document.createElement('canvas'));
        if (scrap.width < bw || scrap.height < bh) {
          scrap.width = Math.max(scrap.width, bw);
          scrap.height = Math.max(scrap.height, bh);
        }
        const sx = scrap.getContext('2d');
        sx.globalCompositeOperation = 'source-over';
        sx.clearRect(0, 0, scrap.width, scrap.height);
        sx.drawImage(kx.canvas, x0, y0, bw, bh, 0, 0, bw, bh);
        sx.globalCompositeOperation = 'source-in';
        sx.fillStyle = SHADE;
        sx.fillRect(0, 0, bw, bh);
        cuts.push([scrap, x0, y0, bw, bh]);
      });
      kx.setTransform(k, 0, 0, k, 0, 0);
      kx.globalCompositeOperation = 'destination-out';
      kx.fill(lid, 'evenodd');
      kx.clip(lid, 'evenodd');
      kx.setTransform(1, 0, 0, 1, 0, 0);
      /* Each copy is faint, so the shadow's edge is soft and two koi together are no darker. */
      kx.globalCompositeOperation = 'source-over';
      kx.globalAlpha = 0.2;
      for (const [scrap, x0, y0, bw, bh] of cuts) {
        for (const [dx, dy] of BLUR) kx.drawImage(scrap, 0, 0, bw, bh, x0 + dx * k, y0 + dy * k, bw, bh);
      }
      kx.restore();
    }

    /* ── Lily ── */

    function layPads() {
      const far = 0.325 * h;
      /* x, y, radius, which way the notch faces (degrees), tone, which group it drifts with, and
         a blossom at its rim: across, down, size, turn. Biggest first: a pad that would lie on one
         already placed (in a short or narrow window) is left out. On a phone, where the words run
         the whole width, there are fewer and they keep to the right edge. */
      const list = small ? [
        [w - 10, 58, 46, 160, 'a', 0, [-40, 24, 16, 0.7]],
        [w - 34, h - 172, 44, 235, 'a', 2, [-36, -30, 17, 0.3]],
        [w - 12, 0.47 * h, 28, 200, 'c', 1],
        [w - 112, h - 106, 24, 30, 'b', 2],
      ] : [
        [w - 48, 62, 78, 150, 'a', 0, [-74, 34, 19, 0.7]],
        [w - 127, h - 163, 66, 240, 'a', 2, [54, -44, 24, 1.1]],
        [w - 238, far, 58, 205, 'a', 1, [44, -38, 26, 0.3]],
        [w - 162, 30, 44, 70, 'b', 0],
        [w - 226, h - 103, 38, 25, 'b', 2],
        [w - 159, far + 62, 36, 320, 'c', 1],
        [w - 49, h - 273, 34, 100, 'c', 2],
        [w * 0.63, h - 115, 28, 290, 'b', 3],
      ];
      pads = [];
      for (const [x, y, r, deg, tone, group, bloom] of list) {
        if (pads.some((p) => Math.hypot(p.hx - x, p.hy - y) < p.r + r + 4)) continue;
        pads.push({ hx: x, hy: y, x, y, r, notch: deg * Math.PI / 180, turn: 0, tone, group, bloom,
          seed: pads.length * 1.7 + 0.6, ox: 0, oy: 0, vx: 0, vy: 0, dip: 0 });
      }
      rings = [];
      drift();
    }
    /* How far a ripple has spread. */
    const spread = (ring, lag = 0) => {
      const u = unit(ring.age / RIPPLE - lag);
      return ring.r0 + 6 + 96 * (1 - (1 - u) * (1 - u));
    };
    /* Where each pad is now: its place, the slow drift it shares with its group, a little of its
       own, and whatever a ripple has pushed it. */
    function drift() {
      for (const p of pads) {
        p.x = p.hx + 6 * Math.sin(clock * 0.13 + p.group * 2.1) + 1.8 * Math.sin(clock * 0.23 + p.seed) + p.ox;
        p.y = p.hy + 5 * Math.cos(clock * 0.11 + p.group * 1.3) + 1.8 * Math.cos(clock * 0.19 + p.seed * 2) + p.oy;
        p.turn = 0.1 * Math.sin(clock * 0.09 + p.seed * 3);
      }
    }
    function stepLily(dt) {
      clock += dt;
      for (const ring of rings) {
        ring.age += dt;
        /* A ripple nudges each pad once, as it reaches it. */
        const out = spread(ring);
        for (const p of pads) {
          if (p === ring.pad || ring.hit.includes(p)) continue;
          const dx = p.x - ring.x, dy = p.y - ring.y, d = Math.hypot(dx, dy) || 1;
          if (out < d - p.r * 0.6) continue;
          ring.hit.push(p);
          const push = 34 * Math.max(0, 1 - d / 280);
          p.vx += dx / d * push;
          p.vy += dy / d * push;
        }
      }
      rings = rings.filter((ring) => ring.age < RIPPLE * 1.2);
      /* A pushed pad swings back to its place. */
      for (const p of pads) {
        p.vx += (-7 * p.ox - 2.6 * p.vx) * dt;
        p.vy += (-7 * p.oy - 2.6 * p.vy) * dt;
        p.ox += p.vx * dt;
        p.oy += p.vy * dt;
        p.dip = Math.max(0, p.dip - dt * 2);
      }
      drift();
    }
    /* How far in each pad is: they come one after another. */
    const padIn = (i) => smooth(0, 1, at * 1.5 - 0.5 * i / Math.max(1, pads.length - 1));

    function paintLily() {
      ctx.clearRect(0, 0, w, deep);
      const tones = { a: [teal, 0.27], b: [teal, 0.2], c: [mix(teal, blue, 0.4), 0.22] };
      const pale = mix(WHITE, blue, 0.4);           /* the koi's pale edge */
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      /* Ripples lie on the water, under the pads: two rings, one after the other. */
      ctx.lineWidth = 1.4;
      for (const ring of rings) {
        for (const lag of [0, 0.2]) {
          const u = ring.age / RIPPLE - lag;
          if (u <= 0 || u >= 1) continue;
          ctx.strokeStyle = rgba(teal, 0.42 * Math.pow(1 - u, 1.4));
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, spread(ring, lag), 0, TAU);
          ctx.stroke();
        }
      }
      shapes = [];
      const gap = 0.2;                              /* half the notch, as an angle */
      pads.forEach((p, i) => {
        const a = padIn(i);
        if (a <= 0) return;
        const rad = p.r * (0.86 + 0.14 * a) * (1 - 0.05 * p.dip);
        const notch = p.notch + p.turn;
        const cx = p.x + Math.cos(notch) * rad * 0.1, cy = p.y + Math.sin(notch) * rad * 0.1;
        const path = new Path2D();
        path.moveTo(cx, cy);
        path.lineTo(p.x + Math.cos(notch + gap) * rad, p.y + Math.sin(notch + gap) * rad);
        path.arc(p.x, p.y, rad, notch + gap, notch - gap + TAU);
        path.closePath();
        shapes.push([path, a]);
        const [col, strength] = tones[p.tone];
        /* the page's own colour first, so nothing under the pad shows through it */
        ctx.globalAlpha = 0.9 * a;
        ctx.fillStyle = page;
        ctx.fill(path);
        ctx.globalAlpha = a;
        ctx.fillStyle = rgba(col, strength);
        ctx.fill(path);
        /* veins, paler than the pad */
        ctx.globalAlpha = 0.6 * a;
        ctx.strokeStyle = page;
        ctx.lineWidth = 1;
        const veins = p.r > 50 ? 11 : p.r > 30 ? 9 : 7;
        for (let v = 1; v < veins; v++) {
          const va = notch + gap + v * (TAU - 2 * gap) / veins;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(p.x + Math.cos(va) * rad * 0.84, p.y + Math.sin(va) * rad * 0.84);
          ctx.stroke();
        }
        ctx.globalAlpha = a;
        ctx.strokeStyle = rgba(col, strength + 0.2);
        ctx.lineWidth = 1.25;
        ctx.stroke(path);
      });
      /* A blossom seen from above: two rings of white petals with the koi's pale edge, and a
         green heart. It rides at the rim of its pad. */
      pads.forEach((p, i) => {
        const a = padIn(i);
        if (!p.bloom || a <= 0) return;
        const [bx, by, size, turn] = p.bloom;
        const x = p.x + bx, y = p.y + by, R = size * (0.7 + 0.3 * a);
        const petal = (ang, len, wide) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(R * 0.1, 0);
          ctx.quadraticCurveTo(len * 0.55, -wide, len, 0);
          ctx.quadraticCurveTo(len * 0.55, wide, R * 0.1, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        };
        ctx.globalAlpha = a;
        ctx.fillStyle = rgba(WHITE, 0.97);
        ctx.strokeStyle = rgba(pale, 1);
        ctx.lineWidth = 1.1;
        for (let n = 0; n < 8; n++) petal(turn + p.turn + n * TAU / 8, R, R * 0.32);
        for (let n = 0; n < 8; n++) petal(turn + p.turn + (n + 0.5) * TAU / 8, R * 0.68, R * 0.27);
        ctx.fillStyle = rgba(teal, 0.7);
        ctx.beginPath();
        ctx.arc(x, y, R * 0.2, 0, TAU);
        ctx.fill();
        const round = new Path2D();
        round.arc(x, y, R * 0.8, 0, TAU);
        shapes.push([round, a]);
      });
      ctx.globalAlpha = 1;
    }

    /* The pond's last word on each frame of the koi: under a pad or a blossom there is no koi. */
    function underPads(kx, fish, scale) {
      const k = kx.getTransform().a / scale;
      kx.save();
      kx.setTransform(k, 0, 0, k, 0, 0);
      kx.globalCompositeOperation = 'destination-out';
      for (const [path, a] of shapes) {
        kx.globalAlpha = a;
        kx.fill(path);
      }
      kx.restore();
    }

    /* ── Both ── */

    const hides = () => (kind === 'ice' ? underIce : underPads);
    function paint() {
      if (!ctx) return;
      if (kind === 'ice') paintIce();
      else paintLily();
    }
    /* Lay the pond out for the window as it is now. */
    function fit(anyway) {
      if (!canvas) return;
      /* With a mouse, the window as it is. Under a finger, the window at its tallest: what is laid
         out while the keyboard is up is laid out for the whole screen, and it is not laid out
         again each time Safari's bars come and go. The layer runs a little below the window, so no
         bare strip shows when the bars go. */
      const touch = !finePointer.matches;
      const nw = window.innerWidth, nh = touch ? Math.max(seenH, window.innerHeight) : window.innerHeight;
      if (anyway !== true && nw === w && (touch ? nh - h < 130 : nh === h)) return;
      w = nw;
      h = nh;
      deep = h + (touch ? 140 : 0);
      small = w < 700 || h < 500;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(deep * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = deep + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      readTheme();
      if (kind === 'ice') layIce();
      else layPads();
      paint();
    }

    /* Whether nothing is moving quickly, so half as many frames will do. */
    const calm = () => at === goal && (kind === 'ice'
      ? holes.every((o) => o.age > 0.6)
      : !rings.length && pads.every((p) => p.dip <= 0 && Math.abs(p.vx) + Math.abs(p.vy) < 0.5));
    function step(dt) {
      const pace = goal > at ? (kind === 'ice' ? GROW : BLOOM) : (kind === 'ice' ? MELT : WILT);
      at = goal > at ? Math.min(goal, at + dt / pace) : Math.max(goal, at - dt / pace);
      if (kind === 'ice') {
        for (const o of holes) o.age += dt;
        holes = holes.filter((o) => mended(o) < 1);
      } else stepLily(dt);
      if (goal === 0 && at === 0) swap();
    }
    function loop(ms) {
      frame = requestAnimationFrame(loop);
      const now = ms / 1000;
      if (last && now - last < (calm() ? 0.03 : 0.014)) return;
      const dt = Math.min(0.05, last ? now - last : 0.016);
      last = now;
      step(dt);
      if (!canvas) return;
      paint();
      /* Ice that has come to rest with no hole in it needs no more frames. */
      if (kind === 'ice' && at === goal && !holes.length) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    /* Keep it moving while there is someone to see it, and they haven't asked for less motion. */
    function run() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!canvas || document.hidden) return;
      if (lessMotion.matches) {
        at = goal;
        holes = [];
        rings = [];
        if (goal === 0) { swap(); return; }
        paint();
        pond.under(hides());
        return;
      }
      last = 0;
      frame = requestAnimationFrame(loop);
    }

    /* Put this one on the pond: growing in, or whole at once. */
    function open(name, whole) {
      kind = name;
      at = whole || lessMotion.matches ? 1 : 0;
      goal = 1;
      clock = 0;
      holes = [];
      canvas = document.createElement('canvas');
      canvas.id = 'cover';
      canvas.setAttribute('aria-hidden', 'true');
      ctx = canvas.getContext('2d');
      ($('#koi') || $('#grid')).after(canvas);
      fit(true);
      pond.under(hides());
      window.addEventListener('resize', fit);
      document.addEventListener('visibilitychange', run);
      lessMotion.addEventListener('change', run);
      run();
    }
    /* Take its layer away, and give the koi back their pond. */
    function shut() {
      if (!canvas) return;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener('resize', fit);
      document.removeEventListener('visibilitychange', run);
      lessMotion.removeEventListener('change', run);
      canvas.remove();
      canvas = ctx = needles = lid = null;
      kind = '';
      at = goal = w = h = 0;
      rim = [];
      from = [];
      sheet = [];
      holes = [];
      pads = [];
      rings = [];
      shapes = [];
      pond.under(null);
    }
    /* The one on the pond has gone. If another was asked for meanwhile, it comes now. */
    function swap() {
      shut();
      if (wanted && currentTheme() === 'light') open(wanted);
    }
    /* Send the one on the pond on its way out. */
    function close() {
      if (!kind) return;
      goal = 0;
      holes = [];
      run();
    }

    /* The visitor asks for one. It shows as long as the page is light; if the other is on the
       pond, that one goes first. */
    function arrive(name) {
      wanted = name;
      if (currentTheme() !== 'light') return;
      if (!kind) open(name);
      else if (kind === name) { goal = 1; run(); }
      else close();
    }
    function leave() {
      wanted = '';
      close();
    }
    /* Which one is on the pond and staying, if any. */
    const here = () => (kind && kind === wanted && goal === 1 ? kind : '');
    /* After the theme changes: off the pond for the dark look, and back, whole, for the light. */
    function repaint() {
      if (currentTheme() !== 'light') shut();
      else if (wanted && !canvas) open(wanted, true);
    }

    /* A click or tap on empty screen. With nothing on the pond it feeds the koi. On ice it breaks a
       hole and the pellet drops in; on a pad it dips the pad; on open water it feeds the koi, and
       among the pads sends a ripple out too. */
    function tap(x, y) {
      const live = kind && goal === 1 && !lessMotion.matches;
      if (live && kind === 'ice') {
        /* The hole opens where the pellet lands, which near the window's edge is a little way in. */
        const spot = pond.landing(x, y);
        if (inside(sheet, spot.x, spot.y)) {
          if (!crack(spot.x, spot.y)) return;
          pond.feed(spot.x, spot.y);
          run();
          return;
        }
      }
      if (live && kind === 'lily') {
        const pad = pads.find((p, i) => padIn(i) > 0.5 && Math.hypot(p.x - x, p.y - y) < p.r);
        if (pad) {
          pad.dip = 1;
          rings.push({ x: pad.x, y: pad.y, r0: pad.r, age: 0, pad, hit: [] });
        } else {
          const spot = pond.feed(x, y) || { x, y };
          rings.push({ x: spot.x, y: spot.y, r0: 0, age: 0, pad: null, hit: [] });
        }
        if (rings.length > 8) rings.shift();
        return;
      }
      pond.feed(x, y);
    }

    /* Which one was asked for and where its drifting has got to, and that put back, whole. */
    const pack = () => (wanted ? [wanted, round(clock)] : null);
    function unpack([name, t], seconds) {
      wanted = name;
      if (currentTheme() !== 'light') return;
      open(name, true);
      clock = t + seconds;
      if (name === 'lily') { drift(); paint(); }
    }
    return { arrive, leave, here, repaint, tap, pack, unpack };
  })();

  /* ── The terminal ───────────────────────────────────────────────
     The whole page. A place's name is the id of its section in "shelf" in index.html: typing or
     tapping the name prints a copy of that section under the prompt.
     To add a place: a line here, a row in the list and a section in "shelf" in index.html, and a
     button in "keys". */
  const PLACES = [
    ['stonefold', 'Stonefold: Budget & Planner, with calendar, reminders, notes'],
    ['mail', 'Stonefold: Mail, one calm inbox'],
    ['otto', 'Mac window layouts'],
    ['books', 'The Books I Keep, your own book catalog'],
    ['sip', 'Time to Sip, water reminders'],
    ['contact', 'what p3rk5 is, and how to write'],
    ['privacy', 'what this site keeps'],
  ];
  /* Other words that open a place: an app's full name, the names Otto's code goes by, and what
     someone looking for a person may type. */
  const ALSO = new Map([
    ['stonefold: budget & planner', 'stonefold'],
    ['stonefold budget & planner', 'stonefold'],
    ['stonefold: mail', 'mail'],
    ['stonefold mail', 'mail'],
    ['the books i keep', 'books'],
    ['time to sip', 'sip'],
    ['code', 'otto'],
    ['git', 'otto'],
    ['about', 'contact'],
    ['email', 'contact'],
    ['hello', 'contact'],
  ]);
  const EXTRAS = [
    ['ls', 'every place on this site'],
    ['theme', 'flip light and dark'],
    ['koi', 'send the koi off, or call them back'],
    ['clear', 'wipe the screen'],
    ['home', 'back to the start'],
  ];
  /* Every other word that does something (see commands). */
  const MORE = ['help', 'whoami', 'who', 'projects', 'open', 'cd', 'cat', 'tide', 'frost', 'ice', 'lily', 'sudo', 'exit'];
  /* Every line a command can answer with, and its colour. "%" is where the visitor's own word goes. */
  const SAID = {
    visitor: ['visitor', ''],
    knows: ['No cookies and no analytics here, so that is all this site knows.', 'dim'],
    nowhere: ['no such place: %. Try ls.', 'err'],
    lost: ['command not found: %', 'err'],
    tryhelp: ['Type help, or tap a name below.', 'dim'],
    tide: ['theme: tide', 'ok'],
    frost: ['theme: frost', 'ok'],
    koiOff: ['0 koi · 0 cookies', 'ok'],
    koiCall: ['Type koi to call them back.', 'dim'],
    koiOn: ['3 koi · 0 cookies', 'ok'],
    koiStill: ['Holding still, as your device asks for less motion. Type koi again to send them off.', 'dim'],
    koiFeed: ['Tap an empty spot to feed them. Type koi again to send them off.', 'dim'],
    iceOff: ['ice melted · 0 cookies', 'ok'],
    iceOn: ['ice on the pond · 0 cookies', 'ok'],
    iceStill: ['Holding still, as your device asks for less motion. Type ice again to melt it.', 'dim'],
    iceTap: ['Tap the ice to crack it. Type ice again to melt it.', 'dim'],
    lilyOff: ['lily pads cleared · 0 cookies', 'ok'],
    lilyOn: ['lily pads on the pond · 0 cookies', 'ok'],
    lilyStill: ['Holding still, as your device asks for less motion. Type lily again to clear them.', 'dim'],
    lilyTap: ['Tap the water to send a ripple. Type lily again to clear them.', 'dim'],
    nicetry: ['Nice try.', 'err'],
    noleaving: ['There is no leaving. Try ls.', 'dim'],
  };
  const tidy = (name) => (name || '').replace(/^\.?\//, '').replace(/\/$/, '');
  /* The place that some words name, or nothing. Hyphens may stand for the spaces in a full name. */
  function placeCalled(words) {
    const name = tidy(words.trim().toLowerCase()).replace(/[\s-]+/g, ' ');
    return PLACES.some(([place]) => place === name) ? name : ALSO.get(name) || '';
  }
  /* Whether these are words of the page's own: a place, a command, or a command and a place. Only such
     words cross to the other site. */
  function known(text) {
    if (!/^[ -~]{1,60}$/.test(text)) return false;
    const [first, ...rest] = text.toLowerCase().split(/ +/), name = tidy(first);
    if (placeCalled(text)) return true;
    if (!rest.length) return MORE.includes(name) || EXTRAS.some(([word]) => word === name);
    return ['open', 'cd', 'cat'].includes(name) && (['~', '/'].includes(rest.join(' ')) || Boolean(placeCalled(rest.join(' '))));
  }
  /* The same words if they are known, else the first of them if that is, else nothing. */
  const plain = (text) => [text, text.split(/\s+/)[0]].find(known) || '';

  /* Whether these letters begin one of the page's own words. What is being typed crosses only if they do. */
  function begins(text) {
    if (text === '') return true;
    if (!/^[ -~]{1,60}$/.test(text)) return false;
    const start = text.toLowerCase(), places = [...PLACES.map(([name]) => name), ...ALSO.keys()];
    return [...places, ...EXTRAS.map(([name]) => name), ...MORE, ...['open', 'cd', 'cat'].flatMap((first) => places.map((name) => first + ' ' + name))]
      .some((name) => name.startsWith(start));
  }

  function terminal(from) {
    const intro = $('#intro'), log = $('#log'), form = $('#prompt'), input = $('#cmd'), keys = $('.keys');
    if (!log || !form || !input) return;
    const typed = $('.typed', form), typedA = $('#typed-a'), typedB = $('#typed-b'), cursor = $('#cursor');
    const shelf = new Map($$('[data-place]').map((s) => [s.id, s]));
    const names = [...PLACES, ...EXTRAS].map(([name]) => name).concat('help', 'whoami', ...ALSO.keys());
    const past = [];
    let at = 0, entry = null, shown = '', tapping = false;
    let quiet = false;                  /* while the page is being redrawn after a crossing */
    const made = new WeakMap();         /* what each printed entry is made of, to redraw it from */
    const note = (...part) => { if (made.has(entry)) made.get(entry).parts.push(part); };

    const SVG = 'http://www.w3.org/2000/svg';
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    /* The small logo that stands in front of a command once it has been run. */
    function mark() {
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('class', 'logo logo--sm');
      svg.setAttribute('viewBox', '8 -146.32 541.6 192.63');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG, 'use');
      use.setAttribute('href', '#logo-name');
      svg.appendChild(use);
      return svg;
    }
    /* One of the lines in SAID. */
    const say = (name, word = '…') => {
      note('say', name);
      const [text, cls] = SAID[name];
      return entry.appendChild(el('p', 'line' + (cls ? ' ' + cls : ''), text.split('%').join(word)));
    };
    /* A name that can be tapped, and what it is. */
    function row(name, note) {
      const line = el('div', 'row');
      const a = el('a', '', name);
      a.href = crossing.home(name);
      a.dataset.cmd = name;
      line.append(a, el('span', 'dim', note));
      return entry.appendChild(line);
    }
    /* Print a place: a copy of its section, without the command line written above it there, and
       without ids, which belong to the one in "shelf". A picture keeps its id as its name, for
       the key that shows it (see pick). A place marked wide takes the whole column. */
    function print(name) {
      note('print', name);
      const from = shelf.get(name), box = el('div', 'printout');
      Array.from(from.cloneNode(true).children).forEach((child) => {
        if (!child.classList.contains('cmdline')) box.appendChild(child);
      });
      $$('[id]', box).forEach((n) => {
        if (n.matches('.win .card')) n.dataset.pic = n.id;
        n.removeAttribute('id');
      });
      if (from.classList.contains('wide')) entry.classList.add('wide');
      entry.appendChild(box);
      decodes(box, quiet);
      shown = name;
    }
    /* An app's pictures: a key under them shows its picture in place, marks itself, and gives
       the line over the picture its name. The address stays as it is. "mac" and "iphone" show the first picture of their set. */
    function pick(key, still) {
      const win = key.closest('.win'), id = key.getAttribute('href').slice(1);
      const card = $$('.card', win).find((c) => c.dataset.pic === id);
      if (!card) return;
      $$('.on', win).forEach((n) => { n.classList.remove('on'); n.removeAttribute('aria-current'); });
      card.classList.add('on');
      const own = $$('.set a', win).find((a) => a.getAttribute('href') === '#' + id);
      if (own) {
        own.classList.add('on');
        own.setAttribute('aria-current', 'true');
        $('.win-title', win).dataset.name = own.textContent;
      }
      /* If the top of the pictures is out of sight, bring it back, so the picture can be seen. */
      const top = win.getBoundingClientRect().top;
      if (top < 0 && !still) scroll(top + window.scrollY - pad);
    }
    function wipe() {
      log.textContent = '';
      window.scrollTo({ top: 0, behavior: 'instant' });
      return 'wiped';
    }

    /* Lay ice or lily pads on the pond, or take away the one that is there. They are for the
       light look only, so typed in the dark one they bring the light. */
    function onPond(name) {
      if (cover.here() === name) {
        cover.leave();
        say(name + 'Off');
        return;
      }
      if (currentTheme() !== 'light') {
        cover.leave();            /* whichever was asked for before, this is the one wanted now */
        setTheme('light');
        say('frost');
      }
      cover.arrive(name);
      say(name + 'On');
      say(name + (lessMotion.matches ? 'Still' : 'Tap'));
    }

    const commands = {
      help() {
        note('help');
        PLACES.forEach(([name, about]) => row(name, about));
        EXTRAS.forEach(([name, about]) => row(name, about));
      },
      /* The same list as at the top of the page. */
      ls() {
        note('ls');
        const list = el('div', 'ls');
        $$('#places > .row').forEach((line) => list.appendChild(line.cloneNode(true)));
        entry.appendChild(list);
      },
      whoami() {
        note('whoami');
        const top = $('#top');
        const line = el('p', 'headline');
        Array.from($('.headline', top).childNodes).forEach((n) => line.appendChild(n.cloneNode(true)));
        entry.append(line, $('.counts', top).cloneNode(true));
        decodes(line, quiet);
      },
      who() {
        say('visitor');
        say('knows');
      },
      projects() { ['stonefold', 'mail', 'otto', 'books', 'sip'].forEach(print); shown = 'projects'; },
      open(...words) {
        const said = tidy(words.join(' ')), place = placeCalled(said);
        if (place) print(place);
        else if (!said || said === '~') return commands.home();
        else say('nowhere', said);
        return undefined;
      },
      cd(...words) { return commands.open(...words); },
      cat(...words) { return commands.open(...(words.length ? words : ['?'])); },
      theme() {
        setTheme(currentTheme() === 'light' ? 'dark' : 'light');
        say(lookName());
      },
      tide() { setTheme('dark'); say('tide'); },
      frost() { setTheme('light'); say('frost'); },
      clear() {
        intro.hidden = true;
        return wipe();
      },
      home() {
        intro.hidden = false;
        cover.leave();
        return wipe();
      },
      /* The koi are there from the start. This sends them off, and calls them back. */
      koi() {
        if (pond.here()) {
          pond.leave();
          say('koiOff');
          say('koiCall');
          return;
        }
        pond.arrive();
        say('koiOn');
        say(lessMotion.matches ? 'koiStill' : 'koiFeed');
      },
      /* Not in help or on a key: a visitor finds them or doesn't. Ice and lily pads
         lie on the pond in the light look, one at a time (see cover). */
      ice() { onPond('ice'); },
      lily() { onPond('lily'); },
      sudo() { say('nicetry'); },
      exit() { say('noleaving'); },
    };

    const pad = 22;
    /* How much of the page is in sight: the window, less a phone's keyboard while it is up.
       (Safari's innerHeight doesn't say: with the keyboard up it changes as the page scrolls.)
       Times scale, so pinching to zoom in makes no difference. */
    const view = window.visualViewport;
    const inSight = () => (view ? view.height * view.scale : window.innerHeight);
    /* Where to scroll to so the prompt sits just above the row of keys. */
    const atPrompt = () =>
      form.getBoundingClientRect().bottom + window.scrollY + pad + (keys ? keys.offsetHeight : 0) - inSight();
    function scroll(top, atOnce) {
      window.scrollTo({ top: Math.max(0, top), behavior: atOnce || lessMotion.matches ? 'instant' : 'smooth' });
    }
    /* Bring what was just printed into view: its first line stays on screen, and the prompt under
       it too when there is room for both. */
    function show(node, atOnce) {
      scroll(Math.min(node.getBoundingClientRect().top + window.scrollY - pad, atPrompt()), atOnce);
    }
    /* Bring the prompt back if it is out of sight. If it isn't, the page stays where it is. */
    function showPrompt(atOnce) {
      const box = form.getBoundingClientRect();
      const end = Math.min(inSight(), keys ? keys.getBoundingClientRect().top : Infinity);
      if (box.top < 0 || box.bottom > end) scroll(atPrompt(), atOnce);
    }
    /* The address follows the place on show, so the page can be linked to with it open.
       Nothing is stored: the address is all there is. */
    let waits = Boolean(from), due = null;
    function address(place) {
      /* Just after a crossing it waits until the page has loaded: a browser still loading looks for
         the part the address names, and would take the cursor out of the prompt. */
      if (waits) { due = place; return; }
      try {
        if (place === crossing.side) place = '';   /* the whole of an app's own address is that app's */
        history.replaceState(null, '', place ? '#' + place : location.pathname + location.search);
      } catch (err) { /* A browser that won't: the address just stays as it was. */ }
    }

    if (waits) {
      const loaded = () => setTimeout(() => { waits = false; if (due !== null) address(due); }, 0);
      if (document.readyState === 'complete') loaded();
      else window.addEventListener('load', loaded, { once: true });
    }

    /* A new entry, with the command that made it. */
    function begin(text, cls) {
      entry = el('section', cls);
      made.set(entry, { text, parts: [] });
      const echo = el('p', 'cmdline');
      echo.append(mark(), document.createTextNode(' ' + (text || '…')));
      entry.appendChild(echo);
    }

    /* The place the address will name once these words have run ('' for none), or null if they
       leave the address as it is. It says which of the addresses they run on. */
    function headedFor(text) {
      const [first, ...rest] = text.toLowerCase().split(/\s+/);
      const place = placeCalled(text) || placeCalled(first);
      if (place) return place;
      const name = tidy(first);
      if (name === 'home' || name === 'clear') return '';
      if (name === 'projects') return name;
      if (name === 'open' || name === 'cd' || (name === 'cat' && rest.length)) {
        const said = tidy(rest.join(' '));
        return placeCalled(said) || (!said || said === '~' ? '' : null);
      }
      return null;
    }
    /* The things that beat in time: the dots and the cursor. */
    const beats = () => [$('#top .pulse'), cursor, ...$$('.pulse, .sf .counts .dot', log)];
    /* A command as it crosses: as typed if its words are all the page's own, else what it comes to. */
    function crossed(text) {
      if (known(text)) return text;
      const own = plain(text), place = headedFor(text);
      return place || (place === '' && tidy(own) !== 'clear' ? 'home' : own);
    }
    /* All the page shows, for the other site to draw again, and the words that lead there. */
    function pack(atOnce) {
      const row = $('.keys-in');
      let places = 0;   /* the newest entries, up to as many places as a state may hold */
      const entries = Array.from(log.children).filter((n) => made.has(n)).slice(-40).reverse()
        .filter((n) => (places += made.get(n).parts.filter(([kind]) => kind === 'print').length) <= crossing.most).reverse();
      return {
        run: waiting.map(crossed),
        begun: begins(input.value) ? input.value : '',
        once: atOnce ? 1 : 0,
        intro: intro.hidden ? 0 : 1,
        focus: document.activeElement === input ? 1 : 0,
        top: round(form.getBoundingClientRect().top),
        keys: row ? Math.round(row.scrollLeft) : 0,
        log: entries.map((n) => {
          const { text: said, parts } = made.get(n), prints = $$('.printout', n);
          return [plain(said), parts.map((part) => {
            if (part[0] !== 'print') return part;
            const on = $('.win .card.on', prints.shift());
            return on ? [...part, on.dataset.pic] : part;
          })];
        }),
        past: past.filter(known).slice(-30),
        beats: beats().slice(0, 100).map((n) => {
          const run = n && n.getAnimations()[0];
          return run && run.currentTime != null ? Math.round(run.currentTime) : -1;
        }),
        ptr: backdrop.pack(),
        koi: pond.pack(),
        cover: cover.pack(),
      };
    }
    /* The apps' pictures that are on screen now. */
    const onScreen = () => $$('.win img', log).filter((img) => {
      const box = img.getBoundingClientRect();
      return box.width && box.bottom > 0 && box.top < window.innerHeight;
    });
    /* The picture each app opens with, fetched from this site while its name is being typed, so that
       it is here at once on the way back. */
    const firsts = new Map();
    function fetchFirst(place) {
      const section = shelf.get(place);
      if (!section || firsts.has(place)) return;
      const shot = ' .shot-' + lookName() + ' img';
      const img = (window.matchMedia('(min-width: 60rem)').matches && $('.first-mac' + shot, section)) || $('.first-phone' + shot, section);
      if (!img) return;
      const first = new Image();
      first.sizes = img.sizes;
      first.srcset = img.srcset;
      first.src = img.src;
      firsts.set(place, first);
    }
    /* The names of the pictures the other site is about to show, for it to ask for early: the picture's
       own name, with its app's in front unless that is Stonefold (see early.js). */
    const pictures = (place) => [...onScreen(), ...(firsts.has(place) ? [firsts.get(place)] : [])]
      .map((img) => /(?:\/(books|sip))?\/([\w-]+)\.jpg$/.exec(img.currentSrc)).filter(Boolean)
      .map(([, app, name]) => (app ? app + '-' : '') + name)
      .filter((name, i, all) => all.indexOf(name) === i).slice(0, 3);

    /* Draw it again as it was, with nothing moving in, and then run the words that brought us. */
    function unpack(from) {
      quiet = true;
      intro.hidden = !from.intro;
      for (const [said, parts] of from.log) {
        begin(said, 'entry printed still');
        for (const [kind, name, picture] of parts) {
          if (kind === 'say') say(name);
          else if (kind === 'print') {
            print(name);
            const key = picture && $$('.set a', entry.lastChild).find((n) => n.getAttribute('href') === '#' + picture);
            if (key) pick(key, true);
          } else commands[kind]();
        }
        log.appendChild(entry);
      }
      shown = '';
      quiet = false;
      past.push(...from.past);
      at = past.length;
      input.value = from.begun;
      const row = $('.keys-in');
      if (row) row.scrollLeft = from.keys;
      if (from.focus && finePointer.matches) input.focus({ preventScroll: true });
      sync();
      /* The prompt goes back to the height it was at in the window, and the rest with it. */
      window.scrollTo({ top: window.scrollY + form.getBoundingClientRect().top - from.top, behavior: 'instant' });
      onScreen().forEach((img) => { img.loading = 'eager'; img.decoding = 'sync'; });
      const late = crossing.since(from.at) * 1000;
      beats().forEach((n, i) => {
        const beat = n && n.getAnimations()[0];
        if (beat && from.beats[i] >= 0) beat.currentTime = from.beats[i] + late;
      });
      from.run.forEach((text) => perform(text, from.once));
    }

    /* The commands given since the other site was asked for. Until it answers, this page is still the
       one on the screen, so whatever is done to it then has to go along (see again). */
    let waiting = [];
    function run(raw, atOnce) {
      const text = raw.trim().slice(0, 60);
      if (!text) return;
      waiting.push(text);
      again(atOnce);
    }
    /* Go where the last of them that names a place belongs, with the page as it is now. */
    function again(atOnce) {
      if (!waiting.length) return;
      waiting = waiting.slice(-8);
      const place = waiting.map(headedFor).filter((name) => name !== null).pop();
      if (crossing.leads(place)) {
        crossing.go(pack(atOnce), pictures(place), place);
        return;
      }
      if (crossing.leaving()) {
        crossing.go(pack(atOnce), pictures());
        return;
      }
      crossing.stay();
      waiting.splice(0).forEach((text) => perform(text, atOnce));
    }
    /* Back on this page after all (it was kept by the browser): nothing waits any more. */
    window.addEventListener('pageshow', (e) => { if (e.persisted) { crossing.stay(); waiting = []; } });

    function perform(text, atOnce) {
      begin(text, 'entry printed');
      if (text && past[past.length - 1] !== text) past.push(text);
      at = past.length;
      shown = '';

      const [first, ...rest] = text.toLowerCase().split(/\s+/);
      const name = tidy(first), place = placeCalled(text) || placeCalled(first);
      let wiped = false;
      if (place) print(place);
      else if (Object.prototype.hasOwnProperty.call(commands, name)) wiped = commands[name](...rest) === 'wiped';
      else {
        say('lost', first || undefined);
        say('tryhelp');
      }
      if (!wiped) {
        log.appendChild(entry);
        show(entry, atOnce);
      }
      /* A command that shows no place (help, theme) leaves the address as it was. */
      if (shown || wiped) address(shown);
    }

    /* ── The prompt ── */

    /* Show what the unseen field holds, with the cursor block where its cursor is. */
    function sync(fresh) {
      const text = input.value;
      const here = document.activeElement === input && input.selectionStart != null ? input.selectionStart : text.length;
      typedA.textContent = text.slice(0, here);
      typedB.textContent = text.slice(here);
      typed.classList.toggle('has-text', text.length > 0);
      cursor.classList.toggle('mid', here < text.length);
      typed.scrollLeft = typed.scrollWidth;
      if (!fresh) return;
      /* A key was just pressed: the cursor shows solid for a moment before it blinks again. */
      cursor.classList.remove('blink');
      void cursor.offsetWidth;
      cursor.classList.add('blink');
    }
    /* A tapped name is typed into the prompt, quickly, and then run. One tapped while another is still
       being typed waits its turn. (Until 2026-12-30 it was dropped: a key pressed straight after
       another, clear above all, did nothing.) The same one tapped again meanwhile is still one, so a
       double click prints once. */
    const next = [];
    let typing = '';
    async function tap(text) {
      if (tapping) {
        if (text !== typing && next[next.length - 1] !== text && next.length < 4) next.push(text);
        return;
      }
      const place = headedFor(text);
      if (crossing.leads(place)) fetchFirst(place);
      if (lessMotion.matches || waiting.length) {
        input.value = '';
        sync();
        run(text);
        if (next.length) tap(next.shift());
        return;
      }
      tapping = true;
      typing = text;
      input.value = '';
      for (const letter of text) {
        input.value += letter;
        sync(true);
        await wait(24);
      }
      await wait(110);
      input.value = '';
      sync();
      tapping = false;
      typing = '';
      run(text);
      if (next.length) tap(next.shift());
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (tapping) return;
      const text = input.value;
      input.value = '';
      sync();
      run(text);
    });
    input.addEventListener('input', () => {
      sync(true);
      showPrompt(true);   /* typing with the prompt out of sight brings it back */
      again();
    });
    /* A phone's keyboard comes up over the page, and Safari leaves the prompt behind it until a
       letter is typed. So when a keyboard's worth of the page goes out of sight while the prompt is
       in use, bring the prompt up above it. */
    if (view) {
      let was = inSight();
      view.addEventListener('resize', () => {
        const now = inSight(), shorter = now < was - 1;
        was = now;
        if (shorter && root.clientHeight - now > 100 && document.activeElement === input) showPrompt();
      });
    }
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        if (!past.length) return;
        e.preventDefault();
        at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
        input.value = past[at] || '';
        sync(true);
      } else if (e.key === 'Tab' && input.value.trim()) {
        /* Tab finishes a name. With nothing typed, Tab moves on down the page as usual. */
        const stem = input.value.trim().toLowerCase();
        const match = names.find((name) => name.startsWith(stem) && name !== stem);
        e.preventDefault();
        if (match) { input.value = match; sync(true); }
      } else if (e.key === 'Escape') {
        input.value = '';
        sync();
      }
    });
    ['focus', 'blur', 'keyup', 'click', 'select'].forEach((type) => input.addEventListener(type, () => sync()));

    /* Anything on the page that names a command runs it when tapped. */
    document.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const key = target.closest('.sf .chips a');
      if (key) {
        e.preventDefault();
        pick(key);
        again();
        return;
      }
      const named = target.closest('[data-cmd]');
      if (named) {
        e.preventDefault();
        if (finePointer.matches) input.focus({ preventScroll: true });
        tap(named.dataset.cmd);
        return;
      }
      if (target.closest('a, button, input, pre') || String(window.getSelection())) return;
      /* A click or tap on empty screen drops a pellet for the koi, if they are there. On ice or
         among lily pads it does a little more (see cover). */
      if (!target.closest('.keys')) { cover.tap(e.clientX, e.clientY); again(); }
      /* With a mouse it also puts the cursor in the prompt, as a terminal would. Not on a phone,
         where it would throw the keyboard up at every touch. */
      if (finePointer.matches) input.focus({ preventScroll: true });
    });
    /* On a narrow screen the keys slide under the theme key, which stays put. One reached from the
       keyboard slides into full view, clear of that key and of the screen's left edge. (Not one that
       is clicked: it would move from under the pointer before the click was done.) */
    if (keys) keys.addEventListener('focusin', (e) => {
      const key = e.target, last = $('[data-cmd="theme"]', keys), row = key.parentElement;
      if (key === last || !key.matches(':focus-visible')) return;
      const box = key.getBoundingClientRect();
      const over = box.right + 8 - last.getBoundingClientRect().left, under = 18 - box.left;
      if (over > 0) row.scrollLeft += over;
      else if (under > 0) row.scrollLeft -= under;
    });
    /* Start typing anywhere and it goes to the prompt. */
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target && target.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key.length === 1 && e.key !== ' ') input.focus({ preventScroll: true });
    });

    /* A link straight to a place, like p3rk5.com/#otto, prints it on arrival. */
    const asked = () => {
      let name = '';
      try { name = tidy(decodeURIComponent(location.hash.slice(1))).toLowerCase(); } catch (err) { name = ''; }
      return placeCalled(name) || (name === 'projects' ? name : '');
    };
    window.addEventListener('hashchange', () => {
      const name = asked();
      if (name) run(name);
      else pictured();
    });
    /* An app's own site opens as this one does, with the app printed below the list, as if its name
       had just been typed. It opens at the top. Only a link to the app itself, to Stonefold's price or
       to one of the app's pictures brings that into sight. */
    function openWith(app) {
      begin(app, 'entry printed still');
      print(app);
      log.appendChild(entry);
      past.push(app);
      at = past.length;
      if (location.hash === '#' + app || (app === 'stonefold' && location.hash === '#price')) settle(() => show(entry, true));
      else pictured();
      if (!asked() || asked() === app) address('');
    }
    /* An old link there to one of the pictures (/#picture-mac-3) shows that picture. */
    function pictured() {
      const win = $$('.win', log).pop(), key = win && $$('.set a', win).find((n) => n.getAttribute('href') === location.hash);
      if (!crossing.side || !key) return;
      pick(key, true);
      settle(() => { if (win.getBoundingClientRect().bottom > inSight()) show(win, true); });
      address('');
    }
    /* Now, and again once the stylesheet is surely here (see below). */
    function settle(see) {
      see();
      if (document.readyState !== 'complete') window.addEventListener('load', see, { once: true });
    }
    if (from) unpack(from);
    else if (crossing.side) openWith(crossing.side);
    if (!from && asked()) {
      run(asked(), true);
      /* Safari can run this script before the stylesheet has arrived, so the place was just put
         in sight by measures that were not yet true (a long place ended up scrolled past its own
         words). Once the page has loaded, put it in sight again, unless the visitor has run
         something else by then. */
      const arrived = entry;
      if (document.readyState !== 'complete') {
        window.addEventListener('load', () => { if (entry === arrived) show(arrived, true); }, { once: true });
      }
    }
    sync();
  }

  /* ── Copy button ────────────────────────────────────────────── */
  function copyButtons() {
    document.addEventListener('click', async (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-copy]') : null;
      if (!btn || btn.classList.contains('done')) return;
      const source = $('code', btn.closest('.codeblock'));
      if (!source) return;
      const label = btn.textContent;
      let said = 'copied';
      try {
        await navigator.clipboard.writeText(source.textContent);
      } catch (err) {
        /* No clipboard access: select the text and try the older way. If that fails too,
           the text stays selected so the visitor can copy it themselves. */
        const range = document.createRange();
        range.selectNodeContents(source);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (err2) { ok = false; }
        if (ok) sel.removeAllRanges();
        else said = 'selected';
      }
      btn.textContent = said;
      btn.classList.add('done');
      setTimeout(() => { btn.textContent = label; btn.classList.remove('done'); }, 1600);
    });
  }

  /* ── Go ─────────────────────────────────────────────────────── */
  function begin(from) {
    root.classList.remove('crossing');
    if (themeMeta) themeMeta.content = currentTheme() === 'light' ? '#f4f6f9' : '#090b0f';
    const seconds = from ? crossing.since(from.at) : 0;
    backdrop.start(from && from.ptr);
    /* Anyone who asks for less motion gets no koi until they type it. Nor does a visit that begins on
       Stonefold's own site (since 2026-12-30): there the page asks a price, and trust with a budget,
       and the koi swam over both. Typing koi calls them there as anywhere. A visitor who comes over
       from another of the sites keeps the koi they had, so a crossing still shows no change. */
    const calm = lessMotion.matches || crossing.side === 'stonefold';
    if (from ? from.koi : !calm) pond.arrive(from && from.koi, seconds);
    if (from && from.cover) cover.unpack(from.cover, seconds);
    systemLight.addEventListener('change', paintTheme);
    decodes(document, Boolean(from));
    terminal(from);
    copyButtons();
  }
  /* Should anything go wrong while it is drawn, the page is asked for afresh, with no state. */
  function redraw(from) {
    try { begin(from); } catch (err) { location.reload(); }
  }
  const sent = 'crossed' in window, from = crossing.read(), sheet = $('link[rel="stylesheet"]');
  /* A state that wasn't right leaves nothing behind, its look included: the page is asked for afresh. */
  if (sent && !from && !location.hash) location.reload();
  else if (!from) {
    /* At /p3rk5/ on Stonefold's site early.js has just asked for its Home: nothing to draw. */
    if (!crossing.side || location.pathname === '/') begin(null);
  } else if (sheet.sheet) redraw(from);
  /* After a crossing, the page is drawn once the stylesheet is here: Safari can run this before it
     has come, and then every measure is wrong. Should it fail, the page is drawn without it when all
     the rest has loaded. */
  else {
    let drawn = false;
    const draw = () => { if (!drawn) { drawn = true; redraw(from); } };
    sheet.addEventListener('load', draw);
    window.addEventListener('load', draw);
  }
})();
