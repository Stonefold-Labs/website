# Address change with p3rk5.com (branch `address-change`)

**Since 2026-12-27 people come to Home itself,** not to `/p3rk5/`: Home is p3rk5.com's page, with Stonefold printed (`CLAUDE.md`, last section). The lines below are brought up to date with that.

Choosing Stonefold on p3rk5.com makes the address bar show stonefoldapp.com while the page looks as if nothing happened, and choosing anything else there brings p3rk5.com back the same way.

## How it works
1. p3rk5.com's script packs what the page shows (look, printed commands, scroll, koi, pictures by name) into the part of a link after the `#`, and opens `stonefoldapp.com/#...`.
2. The browser keeps the old page on screen until the new one is ready to paint. `docs/p3rk5/early.js` hides the new page, takes the state out of the address (it becomes plain `/`), and `script.js` draws the page as it was and shows it.
3. The way back is the same, to `p3rk5.com/#...`.

`early.js` stands after the stylesheet in the head on purpose: ahead of it, Safari ran the script before the stylesheet was in and showed an empty page for about 30 ms in 5 of 25 first switches. After the move, 0 of 60.

## What the browser's own keys do
- **Reload** at stonefoldapp.com: Home afresh, with Stonefold printed. At p3rk5.com: the place its address names.
- **Back:** leaves the page, as it did when p3rk5.com was one address. A crossing takes the last one's place in the browser's history and adds no step. (Until late on 2026-12-26 each crossing was a step of its own. Where the browser had let go of the page before, Back then lost everything printed and the look.)
- **A direct link to p3rk5.com/#stonefold** arrives here, and Back leaves again.
- **No network:** nothing is opened; Stonefold shows in place on p3rk5.com.
- **Something done while the other site still loads** (a second command, letters in the prompt) goes along: the page is packed again and the site asked again. If the second command belongs on the first site, that site's own page is asked for instead, with both: Safari lets nothing else call off a load to another site (`window.stop()` does nothing there). Words that aren't the page's own don't go along: a command reads “…”, and letters in the prompt are gone.

## Changing it
- Off: in p3rk5.com's `script.js`, `const CROSS = true;` becomes `false`. Publish p3rk5.com. This site can stay as it is: Home still opens as it does, and choosing anything else there still leads to p3rk5.com. (`check-live.sh` then says the two scripts differ until Home is written again; after that everything shows in place on both sites. Tried on 2026-12-27.)
- After any change to p3rk5.com's page (Stonefold's section is part of it): in p3rk5.com's repo run `python3 check.py --write-copy <this docs folder>`, put the new SHA-256s into `COPY_SHA256` in `scripts/check.py`, run it and its `--self-test`, publish this site, wait until it is live, then publish p3rk5.com.
- Order matters: p3rk5.com published first would hand its page to an older one here, which may not know what it is told.

## Wording
Two pages' privacy words changed: `docs/privacy/index.html` here (one new paragraph, two half sentences, the date) and the privacy section of p3rk5.com.
