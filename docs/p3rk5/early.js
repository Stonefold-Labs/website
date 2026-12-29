/* Crossing between p3rk5.com and the apps' own sites: the part that runs before anything is painted.
   A page that is about to be drawn again from the state in its address (see "Crossing" in script.js)
   stays unpainted until script.js has drawn it, so the page before it stays on screen instead of an
   empty one. The address is put right at once, so the state isn't left there to be seen or linked to.
   (A browser's own history may still keep the link it came in.)
   The same page on an app's site is marked data-guest, with the app's name. It is that site's Home, and with
   no state it opens with the app printed. On Stonefold's it is also at /p3rk5/, where crossings used to lead:
   opened there with no state, it goes to Home. */
(() => {
  'use strict';
  const root = document.documentElement, guest = root.dataset.guest;
  const m = /^#p1=(light|dark|auto)=([\w.-]{0,200})=([\w-]{1,40000})$/.exec(location.hash);
  if (!m) {
    if (guest && location.pathname !== '/') { root.classList.add('crossing'); location.replace('/'); }
    return;
  }
  const [, look, pictures, state] = m;
  if (look !== 'auto') root.dataset.theme = look;
  root.classList.add('crossing');
  window.crossed = state;
  try { history.replaceState(null, '', guest ? '/' : location.pathname); } catch (err) { /* stays as it was */ }
  /* If script.js never comes, show what there is instead. */
  setTimeout(() => root.classList.remove('crossing'), 5000);
  /* The pictures this page is about to show are asked for now, before the rest of it is even read.
     Only this site's own pictures can be named, and the page never waits for them. A name begins with
     its app's, but for Stonefold's, which on Stonefold's own site stand in no folder of their own. */
  pictures.split('.').map((name) => /^(?:(books|sip)-)?((?:mac|iphone)-[\w-]{1,60})$/.exec(name)).filter(Boolean).slice(0, 4)
    .forEach(([, app = 'stonefold', name]) => {
      new Image().src = '/pictures/' + (app === 'stonefold' && guest === app ? '' : app + '/') + name + '.jpg';
    });
})();
