# Launch day: the launch branches

Rewritten 2026-12-27, when stonefoldapp.com's Home became p3rk5.com's page (its first lines and list of apps, with Stonefold printed below them). The live sites say nothing of the App Store; two branches, one in each repo, hold only what changes on the day Apple releases the app. **Neither has been pushed.** Nothing goes public until the App Store page is live and the owner says yes in the chat that pushes.

## Which branches

| Repo | Folder | Launch branch | Cut from |
|---|---|---|---|
| Website (stonefoldapp.com) | `~/Desktop/01.SDrive/Website` | `claude/launch-day-new-home-6e0e00` | `main` `f80cf15`, by a merge on 2026-12-27 |
| p3rk5.com | `~/Desktop/p3rk5.com` | `claude/launch-day` | `main` `b50bb0b`, by a merge on 2026-12-27 |

They go together: the Website's Home is made from the p3rk5.com branch's files, so publish both or neither.

Older Website copies, all contained in the branch above and out of date: `claude/release-day-recut-1223-87c50e` (`7868496`), `claude/release-day-recut-386b18`, `release-day`, and `origin/release-day` on GitHub. Don't merge any of them into `main`.

## Where Home is changed

**Home's words, buttons, badge and credit line are changed in p3rk5.com's repo, never here:** the `.sf` section of its `index.html`, and "Stonefold's Home" in its `styles.css`. Then, from that repo, `python3 check.py --write-copy <this repo's docs folder>` makes Home here, and the new SHA-256s go in `COPY_SHA256` in `scripts/check.py`. A change made by hand in `docs/index.html` or `docs/p3rk5/` is refused by the check and lost at the next writing.

The one exception is the lines of `docs/index.html` from `<title>` to the canonical link, which are this repo's and are left as they are.

## What the branches change

In p3rk5.com, so on both sites:
- Apple's own black "Download on the App Store" badge, `app-store-badge.svg`, a link to `https://apps.apple.com/app/id6840405495`, ahead of the Guide button. It is 44px tall with 12px between it and the next button (Apple asks for at least 40px, and a quarter of the height clear on every side). The other three buttons are 12px apart too; they were 10. On a computer the words' column is at least 480px wide, so the badge and the buttons stay on one line.
- One line crediting Apple's trademarks, which Apple asks for wherever its badge is used: at the foot of the words' column on a wide page, after the pictures on a narrow one. It lists the Apple names the two sites' pages use (Swift and Xcode are in Otto's section). If a page starts using another, add it, in that `index.html` and in `CREDIT` here.
- `check.py`: the badge and the store link stand together, once (`BADGE_TAG`), the badge is Apple's file, byte for byte, on both sites, and `--write-copy` gives it this site's address.
- `README.md`: a line on the badge.

Here:
- `docs/app-store-badge.svg`, the same file, served from this site.
- `docs/index.html` and `docs/p3rk5/`, written again from that branch.
- The Smart App Banner tag (`apple-itunes-app`, app id 6840405495) on Home, Guide, Privacy and Support (the owner, 2026-12-15). On Home it is among the head lines that are this repo's. It is not on p3rk5.com.
- The guide: the answer "When is Stonefold out?" and its two list entries (down the left, and in "Browse the guide" on a phone) are gone; the search index is rebuilt.
- `scripts/check.py`: the badge is pinned (`BADGE_SHA256`); it and the credit line stand once each in Stonefold's section on Home, word for word (`BADGE_TAG`, `CREDIT`), and nowhere else. "App Store" and "download" are still refused everywhere else. Nine more planted faults in the self-test.

Nothing else. To see it: `git diff origin/main..claude/launch-day-new-home-6e0e00` here, and `git diff origin/main..claude/launch-day` there.

## Keeping them current

Until launch, when either `main` moves, merge it into its launch branch (never rebase, never force-push). Do p3rk5.com first.

1. In p3rk5.com's launch worktree: `git merge origin/main`.
2. In this repo's launch worktree: `git merge origin/main`. Clashes to expect, and what to do:
   - `docs/index.html` and `docs/p3rk5/`: take `main`'s, put the banner line back just above Home's canonical link, and go on to step 3, which makes the rest.
   - `COPY_SHA256` in `scripts/check.py`: take either; step 3 replaces them. Elsewhere in that file keep every rule and pin `main` has and add back only what is listed above.
   - `docs/guide/index.html`: take `main`'s text and take out "When is Stonefold out?" and its two list entries again, then rebuild the search index with `check.guide_index_text` (never by hand).
3. Write Home again (`--write-copy`, above), read the difference, and put in the new SHA-256s (`shasum -a 256 docs/p3rk5/*`).
4. `python3 -I scripts/check.py` says clean, `python3 -I scripts/check.py --self-test` passes, and in p3rk5.com `python3 check.py --there <this docs folder>` is all ok. (Without `--there` it compares with the live site and fails until this site is published. That is expected.)
5. Look at Home on both sites, wide and at 375 by 667, and cross both ways.

## Launch day, in order, each step on the owner's word

1. **Wait.** Do nothing until the App Store page is live and the owner says go. The badge's link led nowhere on 2026-12-23.
2. Open https://apps.apple.com/app/id6840405495 and confirm it shows "Stonefold: Budget & Planner".
3. Bring both branches up to date if either `main` has moved ("Keeping them current"). `git merge-tree --write-tree origin/main <launch branch>` must report no conflict in either repo.
4. **This site first.** Merge the launch branch into `main` with a merge commit (`git merge --no-ff`, so "Taking it back" works) and push, on his yes. Claude's own push here is refused in auto mode by a guard, a dry run included, so either he runs the push himself or he changes the mode for it.
5. Wait a minute or two for GitHub Pages, then run `scripts/check-live.sh` from the merged `main`. Every line should be ok.
6. **Then p3rk5.com,** as soon as step 5 passes. Between the two pushes only this site has the badge, so the crossing jumps a little: keep it short. In that repo run `python3 check.py` (now without `--there`: it reads the live stonefoldapp.com and must be all ok), merge its launch branch into `main` with `--no-ff`, and push, on his yes.
7. Wait a minute or two, then `python3 check.py --live` there, and `scripts/check-live.sh` here once more. Browsers keep the old files for up to 10 minutes.
8. Look at both live sites, wide and at phone width, in Tide and in Frost (the "theme" key): the badge opens the store page from both; crossing by `stonefold` and back moves nothing; the guide has no "When is Stonefold out?" in the page, down the left, or in "Browse the guide".
9. **On an iPhone, in Safari:** the banner shows at the top of stonefoldapp.com. It could not be tried before: Apple says banners don't appear in the simulator, nor for an app that isn't available. p3rk5.com has none, so see whether it moves the page as you cross. If it does, take the banner line off Home only (the badge is there already) and leave it on Guide, Privacy and Support.
10. Privacy page: its date is 27 December 2026. This branch changes nothing a reader of it sees, so the date stays.
11. **Family Sharing.** On the store page's "Supports" section, see whether Family Sharing is listed. Read it there and nowhere else: never install the App Store version on the owner's devices to find out. They run newer TestFlight builds, and 1.0 refuses the notes file those builds have written. Only then change the guide's "Does one purchase cover my family?" (`#decide-does-one-purchase-cover-my-family`). It says "Each person buys it for their own devices" today and may be wrong. Leave it alone until you have seen the page. Rebuild the search index and run `scripts/check.py` after any guide change.
12. Update `CLAUDE.md` and `README.md` here, which still say the app is not available, and this file (delete it once launch is done), only with the owner's word.

## Taking it back

In both repos, this site first, then p3rk5.com, each push on the owner's word: revert the merge commit on `main` (`git revert -m 1 <merge commit>`), push, and check as in steps 5 and 7. Reverting one and not the other leaves the two pages different, and each repo's check says so. To put it up again later, revert the revert; merging the branch a second time would bring nothing back.

The site before all of this is tagged `pre-launch-site-2026-11-21`.

## Apple's badge

The owner chose it on 2026-12-23, sending pictures of Apple's badges ("Can you make the buttons look like these?"), then "Yes, use the badge" to saving Apple's file and accepting its artwork license (the App Store Marketing Artwork License Agreement, at the foot of https://developer.apple.com/app-store/marketing/guidelines/). The file is Apple's US English black badge from `toolbox.marketingtools.apple.com`, unchanged. Apple's rules, read that day: use only its artwork and never change, angle or animate it; one badge to a layout, so there is no second one for the Mac App Store (Stonefold is one purchase with one store page); at least 40px tall, with a quarter of its height clear all round; black is preferred.

## Held or left out, not built (the owner, 2026-12-15: "go with your recommendation")

- "Who makes Stonefold?": left out (the owner, 2026-12-15). No page names the owner; the Privacy page's last line says Stonefold is made by p3rk5 (since 2026-12-21).
- Structured data (SoftwareApplication, $29.99): as understood from Google's guidance, a price shows in results only with real ratings or reviews, which a new app has none of, and it would add an inline script block that `CLAUDE.md` rules out. Revisit once the store shows ratings.
- "Data Not Collected": only once the App Store privacy label is live.
- A "For writers" entry: waits for his say after launch (it needs "download" for the pictures).
