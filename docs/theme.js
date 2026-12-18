/* The theme picker. One of the site's small scripts; it reaches no network.

   The page wears one of the site's two themes, Tide (dark) or Frost (light). This script sets one word on the page,
   "tide" or "frost", and keeps that word in this browser, and only after a theme has been picked. Until then the
   page follows the device: Tide when the device is dark, Frost when it is light. It asks no server for anything and
   sends nothing anywhere. */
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
    var toggle = document.getElementById("theme-toggle");
    var menu = document.getElementById("theme-menu");
    if (!toggle || !menu) {
      return;
    }
    var name = toggle.querySelector(".theme-name");
    var options = menu.querySelectorAll("[data-look]");

    function show() {
      var now = current();
      for (var i = 0; i < options.length; i += 1) {
        var look = options[i].getAttribute("data-look");
        options[i].setAttribute("aria-pressed", look === now ? "true" : "false");
        if (look === now && name) {
          name.textContent = options[i].querySelector("strong").textContent;
        }
      }
    }

    function open(yes) {
      menu.hidden = !yes;
      toggle.setAttribute("aria-expanded", yes ? "true" : "false");
    }

    toggle.hidden = false;
    show();

    toggle.addEventListener("click", function () {
      open(menu.hidden);
    });

    for (var i = 0; i < options.length; i += 1) {
      options[i].addEventListener("click", function (event) {
        var look = event.currentTarget.getAttribute("data-look");
        if (!known(look)) {
          return;
        }
        saved = look;
        apply();
        try {
          window.localStorage.setItem("theme", look);
        } catch (unavailable) {
          /* Private windows may refuse. The theme still changes for this page. */
        }
        show();
        open(false);
        toggle.focus();
      });
    }

    document.addEventListener("click", function (event) {
      if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) {
        open(false);
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !menu.hidden) {
        open(false);
        toggle.focus();
      }
    });

    if (prefersDark.addEventListener) {
      prefersDark.addEventListener("change", function () {
        apply();
        show();
      });
    }
  });
})();
