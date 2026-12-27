/* Crossing between p3rk5.com and stonefoldapp.com: the part that runs before anything is painted.
   A page that is about to be drawn again from the state in its address (see "Crossing" in script.js)
   stays unpainted until script.js has drawn it, so the page before it stays on screen instead of an
   empty one. The address is put right at once, so the state isn't left there to be seen or linked to.
   (A browser's own history may still keep the link it came in.)
   The copy of this page on Stonefold's site is marked data-guest. It is only for someone who comes
   from p3rk5.com: opened in any other way, it goes to that site's own Home. */
(() => {
  'use strict';
  const root = document.documentElement, guest = root.hasAttribute('data-guest');
  const m = /^#p1=(light|dark|auto)=([\w.-]{0,200})=([\w-]{1,40000})$/.exec(location.hash);
  if (!m) {
    if (guest) { root.classList.add('crossing'); location.replace('/'); }
    return;
  }
  const [, look, pictures, state] = m;
  if (look !== 'auto') root.dataset.theme = look;
  root.classList.add('crossing');
  window.crossed = state;
  try { history.replaceState(null, '', guest ? '/' : location.pathname); } catch (err) { /* stays as it was */ }
  /* If script.js never comes, show what there is instead. */
  setTimeout(() => {
    if (!root.classList.contains('crossing')) return;
    if (guest) location.replace('/');
    else root.classList.remove('crossing');
  }, 5000);
  /* The pictures this page is about to show are asked for now, before the rest of it is even read.
     Only this site's own pictures can be named, and the page never waits for them. */
  pictures.split('.').filter((name) => /^(mac|iphone)-[\w-]{1,60}$/.test(name)).slice(0, 4).forEach((name) => {
    new Image().src = (guest ? '/pictures/' : '/pictures/stonefold/') + name + '.jpg';
  });
})();
