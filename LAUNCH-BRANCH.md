# Launch day: the launch branch

Rewritten 2026-12-15, brought in line with the redesigned site on 2026-12-23. The site on `main` is live and says the app is not out yet; this branch holds only what changes on the day Apple releases the app. It was last brought up to date with `main` (`e35298c`) on 2026-12-23, by a merge, so it can be pushed without force.

**Which branch.** The current one is the local branch `claude/release-day-recut-1223-87c50e`, called "the launch branch" below. It has not been pushed. Two older copies carry the name `release-day` and are out of date: `origin/release-day` on GitHub (`6657fa7`, 2026-12-15) and the local `release-day` (`b042a29`, 2026-12-10). Both are contained in the launch branch. Don't merge either of them into `main`.

## What the branch changes

- Home: Apple's own black "Download on the App Store" badge (`docs/app-store-badge.svg`), a link to `https://apps.apple.com/app/id6840405495`, the one store link on the site, in the hero ahead of the Guide key; and the Smart App Banner tag (`apple-itunes-app`, app id 6840405495), also on the Guide, Privacy and Support pages (the owner, 2026-12-15).
- Home's footer: one line crediting Apple's trademarks, which Apple asks for wherever its badge is used, once on a site. It lists the Apple names the four pages use; if a page starts using another, add it there.
- `docs/styles.css`: the badge's place and size, the credit line, and a closer footer in a short window so Home still fits one screen.
- The guide: the answer "When is Stonefold out?" and its two list entries (one in the list down the left, one in "Browse the guide" on a phone) are gone; the search index is rebuilt.
- `scripts/check.py`: the store link is in `OUTSIDE_LINKS`; "app store" is out of the words it refuses ("download" is still refused in a page's words); the badge is pinned by its SHA-256, and it and the store link may stand only together, once, on Home (`BADGE_TAG`), with four self-tests; and the self-test for "Soon on the App Store." plants "Coming soon." instead.

Nothing else. To see exactly what is left, run `git diff origin/main..claude/release-day-recut-1223-87c50e`.

## Keeping it current

Until launch, if `main` changes, merge `origin/main` into the launch branch (never rebase, never force-push). If a conflict is in `scripts/check.py`, keep every rule and pin `main` has and add back only what is listed above. If a conflict is in `docs/guide/index.html`, take `main`'s text and take out the two "When is Stonefold out?" list entries again; then rebuild the search index with `check.guide_index_text` (never edit it by hand) and run `python3 -I scripts/check.py` and `python3 -I scripts/check.py --self-test`. Before the merge to `main`, `git merge-tree --write-tree origin/main claude/release-day-recut-1223-87c50e` must report no conflict.

## Held or left out, not built (the owner, 2026-12-15: "go with your recommendation")

- "Who makes Stonefold?": left out (the owner, 2026-12-15). No page names the owner; the Privacy page's last line says Stonefold is made by p3rk5 (since 2026-12-21).
- Structured data (SoftwareApplication, $29.99): as understood from Google's guidance, a price shows in results only with real ratings or reviews, which a new app has none of, and it would add an inline script block that `CLAUDE.md` rules out. Revisit once the store shows ratings.
- "Data Not Collected": only once the App Store privacy label is live.
- A "For writers" entry: waits for his say after launch (it needs "download" for the pictures).

## Apple's badge

The owner chose it on 2026-12-23, sending pictures of Apple's badges ("Can you make the buttons look like these?"), then "Yes, use the badge" to saving Apple's file and accepting its artwork license (the App Store Marketing Artwork License Agreement, at the foot of https://developer.apple.com/app-store/marketing/guidelines/). The file is Apple's US English black badge from `toolbox.marketingtools.apple.com`, unchanged. Apple's rules, read that day: use only its artwork and never change, angle or animate it; one badge to a layout, so there is no second one for the Mac App Store (Stonefold is one purchase with one store page); at least 40px tall, with a quarter of its height clear all round; black is preferred. It stands in for the plain "App Store" button the branch had before.

## Launch day, in order, each step on the owner's word

1. **Wait.** Do nothing until the App Store page is live and the owner says go. The badge's link 404s before that (it did on 2026-12-23).
2. Open https://apps.apple.com/app/id6840405495 and confirm it shows "Stonefold: Budget & Planner".
3. Bring the launch branch up to date if `main` has moved ("Keeping it current"), then merge it into `main` with a merge commit (`git merge --no-ff`, so "Taking it back" works) and push, on his yes. Never push it over `main` any other way.
4. Wait a minute or two for Pages, then run `scripts/check-live.sh`. It compares the live site with the local files, so run it from the merged `main`, not from an unmerged branch.
5. Privacy page: set its "Last changed" date to launch day only if that page changed (this branch adds only the banner tag, which a reader of the policy doesn't see, so the date stays). Its date is 21 December 2026.
6. Look at the live Home and the guide, wide and at phone width, in Tide and in Frost (the "theme" key at the right end of the bar of keys changes them): the badge opens the store page; the banner shows in an iPhone's Safari; the guide has no "When is Stonefold out?", in the page, in the list down the left or in "Browse the guide" on a phone. Guide, Privacy and Support are reached from the bar of keys at the foot of the window; the footer has only the © line and the mail address.
7. **Family Sharing.** On the store page's "Supports" section, see whether Family Sharing is listed. Read it there and nowhere else: never install the App Store version on the owner's devices to find out. They run newer TestFlight builds, and 1.0 refuses the notes file those builds have written. Only then change the guide's "Does one purchase cover my family?" (`#decide-does-one-purchase-cover-my-family`). It says "Each person buys it for their own devices" today and may be wrong. Leave it alone until you have seen the page. Rebuild the search index and run `scripts/check.py` after any guide change.
8. Update `CLAUDE.md` and `README.md`, which still say the app is not available, and this file (delete it once launch is done) only with the owner's word.

## Taking it back

The old site is tagged `pre-launch-site-2026-11-21`, but the right undo for launch day is to revert the merge commit on `main` (`git revert -m 1 <merge commit>`) and push, on the owner's word.
