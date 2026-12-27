/* Home remembers the look. One of the site's small scripts; it reaches no network.

   Home is p3rk5.com's page, with Stonefold printed, and that page keeps nothing in the browser. The rest of this site
   does keep one word, "tide" or "frost", and only after the reader has changed the look (see theme.js). So that Home
   and the other pages always agree, this script reads that word when Home opens, and writes it when the reader changes
   the look there, with the theme key or by typing. Until then Home follows the device, as every page here does.

   Someone who comes over from p3rk5.com sees Home in the look they had there, whatever the word says. Nothing is
   written down on arrival. If they chose that look there, it is written when they open another page of this site from
   Home, so that the next page looks the same. If they chose none, a word kept here earlier stays as it is. Whatever a
   link says, only "tide" or "frost" can be written, and only once the reader has pressed or typed something here. */
(() => {
  "use strict";

  const root = document.documentElement;

  const keep = () => {
    if (window.navigator.userActivation && !window.navigator.userActivation.hasBeenActive) return;
    try {
      window.localStorage.setItem("theme", root.getAttribute("data-theme") === "light" ? "frost" : "tide");
    } catch (unavailable) {
      /* Private windows may refuse. The look still changes for this page. */
    }
  };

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
  } else if (root.hasAttribute("data-theme")) {
    const leaving = (event) => {
      if (event.button > 1) return;
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (link && link.origin === window.origin && link.pathname !== "/") keep();
    };
    document.addEventListener("click", leaving);
    document.addEventListener("auxclick", leaving);
  }

  new MutationObserver(keep).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
})();
