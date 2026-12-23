/* The word set apart in Home's headline unscrambles, as "minds its own business" does on p3rk5.com (the owner,
   2026-12-18: "can you make the "private" do the same animation ...").

   When the page opens, the word shows as code characters that settle into its letters from left to right, and it does
   so again, quicker, when the pointer passes over it. That is all this script does. It keeps nothing in the browser,
   sends nothing anywhere, and asks no server for anything.

   The word itself never leaves the page: it keeps its place, and a screen reader always has the real one. The
   characters are drawn over it by the stylesheet (.hl.busy), so no line of the headline can move. For anyone whose
   device asks for less motion, or for its own colours, the word just stands there. */
(() => {
  "use strict";

  const still = window.matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const GLYPHS = "01<>/\\[]{}#$%&*+=_";

  function scramble(el, ms) {
    if (still.matches || el.classList.contains("busy")) return;
    const word = el.textContent;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      const shown = Math.floor(p * word.length);
      let out = "";
      for (let i = 0; i < word.length; i++) {
        out += i < shown || word[i] === " " ? word[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.setAttribute("data-shown", out);
      el.classList.toggle("busy", p < 1);
      if (p < 1) requestAnimationFrame(step);
    };
    step(t0);
  }

  function start() {
    const el = document.querySelector("h1 .hl");
    if (!el) return;
    scramble(el, 1100);
    el.addEventListener("pointerenter", () => scramble(el, 600));
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
