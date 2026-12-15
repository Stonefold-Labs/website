# Launch day: the `release-day` branch

Rewritten 2026-12-15. The site on `main` is the launch version and is live; this branch holds only what changes on the day Apple releases the app. It was brought up to date with `main` on 2026-12-15 (a merge, so it can be pushed without force).

## What the branch changes

- Home: the App Store button (`https://apps.apple.com/app/id6840405495`, the one store link on the site, in the hero) and the Smart App Banner tag (`apple-itunes-app`, app id 6840405495), also on the Guide, Privacy and Support pages (the owner, 2026-12-15).
- The guide: the answer "When is Stonefold out?" and its two entries in the list down the left are gone; the search index is rebuilt.
- `scripts/check.py`: allows that one link and the word "app store"; the "coming soon" test page is no longer needed.

Nothing else. To see exactly what is left, run `git diff origin/main..release-day`.

## Keeping it current

Until launch, if `main` changes, merge `origin/main` into `release-day` (never rebase, never force-push). If a conflict is in `docs/guide/index.html`, take `main`'s text and take out the two "When is Stonefold out?" list entries again; then rebuild the search index with `check.guide_index_text` (never edit it by hand) and run `python3 -I scripts/check.py`. Before the merge to `main`, `git merge-tree --write-tree origin/main release-day` must report no conflict.

## Held or left out, not built (the owner, 2026-12-15: "go with your recommendation")

- "Who makes Stonefold?": left out (the owner, 2026-12-15). His name stays on the Privacy page's last line only.
- Apple's "Download on the App Store" badge: waits for the badge file from Apple's marketing tools (a download he must allow) and Apple's badge rules; `check.py` refuses the word "download".
- Structured data (SoftwareApplication, $29.99): as understood from Google's guidance, a price shows in results only with real ratings or reviews, which a new app has none of, and it would add an inline script block that `CLAUDE.md` rules out. Revisit once the store shows ratings.
- "Data Not Collected": only once the App Store privacy label is live.
- A "For writers" entry: waits for his say after launch (it needs "download" for the pictures).

## Launch day, in order, each step on the owner's word

1. **Wait.** Do nothing until the App Store page is live and the owner says go. The button 404s before that.
2. Open https://apps.apple.com/app/id6840405495 and confirm it shows "Stonefold: Budget & Planner".
3. Merge `release-day` into `main` and push (his yes). Never push `release-day` over `main` any other way.
4. Wait a minute or two for Pages, then run `scripts/check-live.sh`. It compares the live site with the local files, so run it from the merged `main`, not from an unmerged branch.
5. Privacy page: set its "Last changed" date to launch day only if that page changed (this branch does not change it). Its date was 12 December 2026 on 2026-12-15.
6. Look at the live Home and the guide, wide and at phone width, light and dark: the button opens the store page; the banner shows on an iPhone's Safari; the guide has no "When is Stonefold out?".
7. **Family Sharing.** On the store page's "Supports" section, see whether Family Sharing is listed. Only then change the guide's "Does one purchase cover my family?" (`#decide-does-one-purchase-cover-my-family`). It says "Each person buys it for their own devices" today and may be wrong. Leave it alone until you have seen the page. Rebuild the search index and run `scripts/check.py` after any guide change.
8. Update `CLAUDE.md` and `README.md`, which still say the app is not available, and this file (delete it once launch is done) only with the owner's word.

## Taking it back

The old site is tagged `pre-launch-site-2026-11-21`, but the right undo for launch day is to revert the merge commit on `main` (`git revert -m 1 <merge commit>`) and push, on the owner's word.
