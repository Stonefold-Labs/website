/* The theme key. One of the site's small scripts; it reaches no network.

   The page wears one of the site's two themes, Tide (dark) or Frost (light). This script sets one word on the page,
   "tide" or "frost", and keeps that word in this browser, and only after the theme key has been pressed. Until then
   the page follows the device: Tide when the device is dark, Frost when it is light. It asks no server for anything
   and sends nothing anywhere. */
(function () {
  "use strict";

  var root = document.documentElement;
  var themes = ["tide", "frost"];
  var prefersDark = window.matchMedia("(prefers-color-scheme: dark)");

  function known(word) {
    return themes.indexOf(word) !== -1;
  }

  var saved = null;
  try {
    saved = window.localStorage.getItem("theme");
  } catch (unavailable) {
    saved = null;
  }
  /* The earlier light and dark switch kept "light" or "dark". They become the two themes. A word for a theme the
     site no longer has is passed over, and the page follows the device again. */
  if (saved === "light") {
    saved = "frost";
  } else if (saved === "dark") {
    saved = "tide";
  }
  if (!known(saved)) {
    saved = null;
  }

  function current() {
    return saved || (prefersDark.matches ? "tide" : "frost");
  }

  function apply() {
    root.setAttribute("data-theme", current());
  }

  apply();

  document.addEventListener("DOMContentLoaded", function () {
    var key = document.getElementById("theme-toggle");
    if (!key) {
      return;
    }

    /* The key reads "theme", as p3rk5.com's does. Its spoken name says which theme a press brings. */
    function show() {
      key.setAttribute("aria-label", current() === "tide" ? "Switch theme to Frost" : "Switch theme to Tide");
    }

    key.hidden = false;
    show();

    key.addEventListener("click", function () {
      saved = current() === "tide" ? "frost" : "tide";
      apply();
      try {
        window.localStorage.setItem("theme", saved);
      } catch (unavailable) {
        /* Private windows may refuse. The theme still changes for this page. */
      }
      show();
    });

    if (prefersDark.addEventListener) {
      prefersDark.addEventListener("change", function () {
        apply();
        show();
      });
    }
  });
})();
