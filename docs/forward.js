/* Leads a reader on to where this page is now, on p3rk5.com. It asks no server for anything and keeps nothing.

   The new address is written on the page's <html> tag (data-to), and this adds what a link may carry behind it: the part
   after the "#", which names a place on the page or a picture, and anything after a "?". With scripts off the page's
   own <noscript> line leads to the same page, without that part. (A link that begins "#p1=" was made to carry the page
   between the old sites, until 2026-12-30. It means nothing there.) */
(() => {
  "use strict";
  const root = document.documentElement, to = new URL(root.dataset.to);
  const part = window.location.hash;
  if (part && !part.startsWith("#p1=")) to.hash = part;
  to.search = window.location.search;
  /* Nothing is shown on the way. Should the new page not come, the line that says where it is shows after all. */
  root.hidden = true;
  setTimeout(() => { root.hidden = false; }, 4000);
  window.location.replace(to.href);
})();
