/* Home remembers the look. One of the site's small scripts; it reaches no network.

   Home is p3rk5.com's page, opened at Stonefold, and that page keeps nothing in the browser. The rest of this site
   does keep one word, "tide" or "frost", and only after the reader has changed the look (see theme.js). So that Home
   and the other pages always agree, this script reads that word when Home opens, and writes it when the reader changes
   the look there, with the theme key or by typing. Until then Home follows the device, as every page here does.

   Someone who comes over from p3rk5.com sees Home in the look they had there, whatever the word says, and nothing a
   link brings is ever written down: only a change made after the reader has pressed or typed something on this page. */
(() => {
  "use strict";

  const root = document.documentElement;

  if (!root.classList.contains("crossing")) {
    let word = null;
    try {
      word = window.localStorage.getItem("theme");
    } catch (unavailable) {
      word = null;
    }
    /* "light" and "dark" are what an earlier version of the site kept. */
    if (word === "frost" || word === "light") root.setAttribute("data-theme", "light");
    if (word === "tide" || word === "dark") root.setAttribute("data-theme", "dark");
  }

  new MutationObserver(() => {
    if (window.navigator.userActivation && !window.navigator.userActivation.hasBeenActive) return;
    try {
      window.localStorage.setItem("theme", root.getAttribute("data-theme") === "light" ? "frost" : "tide");
    } catch (unavailable) {
      /* Private windows may refuse. The look still changes for this page. */
    }
  }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
})();
