# Stonefold — the website

> **The app is out,** on the App Store for iPhone and iPad since 2026-12-29, and Home links to it with Apple's badge. The site before the launch version is tagged `pre-launch-site-2026-11-21`.

The public site for stonefoldapp.com (before 2026-11-18, stonefoldlabs.com, which now redirects here): a home page that presents the Stonefold app, a guide, a privacy page and a support page. Hand-written HTML and one stylesheet. No build step, no cookies, no analytics, nothing loaded from anyone else. A few small scripts of our own.

It was put up for three reasons, in order: Apple requires an organization to have a public website and an e-mail address on its own domain before it can enroll in the Developer Program, and the app was then to be published by a small company (dissolved on 2026-12-21); the app's App Store listing needs a privacy policy URL and a support URL; and people should be able to see what the app does. The last two still hold.

## Where things are

```
docs/              the published pages (GitHub Pages only publishes a folder with this name)
  index.html         Home: p3rk5.com's page, with Stonefold printed below the list (2026-12-27). Written by p3rk5.com's repo, but for the lines from the title to the canonical link (`CLAUDE.md`, last section)
  how-it-works/      forwards to the guide's first chapter, How it works (2026-11-25)
  questions/         forwards to the guide's last chapter, Questions (2026-11-25)
  guide/             the guide: one short page, How it works and the questions people ask before they decide, with its search (since 2026-12-04; the app's own Help teaches each part). There is no features/ since 2026-11-21.
  pictures/          pictures of the app: 9 Mac and 7 iPhone shots, each in the site's 2 looks, tide and frost (since 2026-12-19)
  privacy/index.html https://stonefoldapp.com/privacy/
  support/index.html https://stonefoldapp.com/support/
  p3rk5/             Home's stylesheet and scripts, and the page once more for old links; made in p3rk5.com's repo, never edited here (`CLAUDE.md`, last section)
  look.js            keeps the look on Home, as theme.js does on every other page (2026-12-27); pinned in scripts/check.py
  404.html           shown for any address that doesn't exist
  styles.css
  app-store-badge.svg  Apple's own badge, unchanged, for the link to the App Store on Home (2026-12-29); pinned in scripts/check.py
  theme.js           the theme key: Tide or Frost (the picker's menu went on 2026-12-19; flip.js, the tilting row of pictures, on 2026-12-18)
  backdrop.js        the moving dots behind every page, as on p3rk5.com (2026-12-18); pinned in scripts/check.py
  fonts/             stonefold-display.woff2: the name as the logo wherever it is written (`scripts/build-font.py`); the headings' font until 2026-12-18
  guide/search.js    the guide's search, on the guide's pages only, with guide/search-index.js, the words it reads
  favicon.svg        the app's icon as it is since 2026-12-18 (the stones blue to mint on near black), for the browser tab
  brand/             the mark, for light and for dark: the owner's, moved to the middle of its square on 2026-11-17
  robots.txt
  sitemap.xml        the pages a person reads, for search engines; python3 -I scripts/check.py --sitemap rebuilds it
  CNAME              tells GitHub Pages the site's address
  .nojekyll          tells GitHub Pages to publish the files as they are
scripts/
  check.py           run before every commit
  check-live.sh      run after every push, once the site is live
  strip-jpeg.py      copies a picture without its Exif, XMP or comments
  build-font.py      draws docs/fonts/stonefold-display.woff2 (needs fonttools and brotli; run it with a virtual environment's python)
PUBLISHING.md      the owner's steps for putting it on the internet, as exact clicks
CLAUDE.md          the rules for any chat that edits the site
```

## Looking at it on this Mac

```bash
python3 -m http.server 4731 --bind 127.0.0.1 --directory docs
```

Then open http://localhost:4731 in a browser. Stop it with Control-C. Opening the files by double-clicking won't work: the pages link to each other by address.

## Before every commit

```bash
python3 -I scripts/check.py
```

It must say `clean`. It fails on any script but `theme.js`, `backdrop.js`, Home's own (`p3rk5/early.js`, `p3rk5/script.js`, `look.js`) and, on the guide's pages, `guide/search.js` and its index (each pinned or checked in the check), anything loaded from another site, a dead link, a retired app name, or a claim the house rules (`../Stonefold/HOUSE-RULES.md` §4) don't allow yet. `python3 -I scripts/check.py --self-test` proves each rule can fail.

## Where it stands

**Launch day, 2026-12-29.** Both this site and p3rk5.com show Apple's badge, which opens the app's store page. `CLAUDE.md`, "Launch day, 2026-12-29", says what changed and why.

**Taking launch day back,** if it is ever needed. Each push is on the owner's word: this site first, then p3rk5.com, or their pages differ and each repo's check says so.

1. Here, on `main`: `git revert -m 1 aea85fb`. It stops on two files:
   - `LAUNCH-BRANCH.md`, deleted since: `git rm LAUNCH-BRANCH.md`.
   - `docs/guide/search-index.js`: never fix it by hand, rebuild it from the pages:

     ```bash
     python3 -I -c "import sys, pathlib; sys.path.insert(0, 'scripts'); import check; s = pathlib.Path('docs'); (s / 'guide' / 'search-index.js').write_text(check.guide_index_text(s), encoding='utf-8')"
     ```

   Then `git add docs/guide/search-index.js` and `git revert --continue`. The family answer is a later change and stays.
2. `python3 -I scripts/check.py` says clean. Push, wait a minute or two, run `scripts/check-live.sh`.
3. In p3rk5.com, on `main`: `git revert -m 1 9768539`, push, then `python3 check.py --live`.

To put it up again later, revert the reverts. Merging the old branches a second time brings nothing back.

### Before launch (2026-11-15)

Live at https://stonefoldlabs.com since 2026-11-13, and, since 2026-11-18, at https://stonefoldapp.com, the main address (the owner's choice; `PUBLISHING.md` Part 9 is the move). stonefoldlabs.com redirects to it, keeping the path. Since 2026-12-08 the site shows support@stonefoldapp.com (iCloud+ Custom Email Domain); support@stonefoldlabs.com (Proton) still works but is no longer shown. Served by GitHub Pages from the public repo `Stonefold-Labs/website` (branch `main`, folder `/docs`), with Cloudflare on "DNS only". The name on each commit is set for this repo only (`PUBLISHING.md`, Part 1). `PUBLISHING.md` says which parts are done; its Part 8, the company's day, was done on 2026-11-17 and is history since the company was dissolved on 2026-12-21. Any change: edit, `python3 -I scripts/check.py`, commit, push (on the owner's yes), then `scripts/check-live.sh`.

No page names the company: since 2026-12-02 (house rules decision 73) the app is sold under the owner's own name, the footer says only "© 2026 p3rk5" (since 2026-12-18, the name he publishes under, linking to p3rk5.com; "© 2026 Stonefold" before), and since 2026-12-21 no page names the owner either: the privacy page says p3rk5 makes Stonefold (`CLAUDE.md`, "No company name on the site").

**One app (2026-11-15).** What went live on 2026-11-13 listed five apps. That day the owner decided to make one app, Stonefold, from the five, and on 2026-11-15 he asked for the site to match and to be "a really cool way to show what the app is capable of while highlighting the encryption, privacy, and security focus of it." The pages were reworked that day:

- **Home** presents Stonefold: its four sections with what each can do, how they work together, a band on encryption, privacy and security, what can leave with you, and where the app stands. Privacy, Support and the "not here" page were brought in line.
- **The five apps' names are gone** from every page, and `scripts/check.py` now refuses them. The game inside the app is mentioned only by the owner's line, "There is a small flock in here somewhere.", and the check refuses any other mention. (Launch version, 2026-11-21: the owner had the line taken off Home, so no page mentions the game.)
- **Every sentence about privacy, encryption or security** was held to house rules §4 and the app's `SPEC.md` §4, §6 and §21.2 as they stood on 2026-11-15. The words were drafted by Sonnet from a list of allowed facts and then checked one by one. Nothing is said about sync or sharing, which are not built, and nothing about Export Everything or the one Help, which were still being built.
- **No second script.** The design is HTML and CSS: nothing moves.
- **What was dropped.** A design paused on 2026-11-13 gave each of the five apps a page of its own with screenshots, and a rail of the five apps' signs. It is overtaken, and is kept only on the local branch `paused/five-app-pages-2026-11-13`, which is not for pushing: its screenshots show the five apps under their old names. Carried over from it: the corner mark and the rail (now for the app's sections), the signs on a stone wall beside the headline, the rules for pictures with `scripts/strip-jpeg.py`, and the check's rules for `.jpg` files.

## Pictures of the app

The app's own tests write pictures of its screens, but on 2026-11-15 none was fit for a public page: the Mac's are drawn without a window around them, show a black bar where the selected row is, carry a warning that the test Mac has no password, use data named "Made-up…", and Welcome shows a stand-in icon. So each section on Home has a drawing where its picture will go: shapes only, no words, in a `<figure class="slot">`. The page says the pictures are drawings for now.

**Update 2026-11-18:** the owner asked for real screenshots throughout. The pictures from 2026-11-15/16 (kept in `~/Library/Developer/Xcode/DerivedData/Stonefold-pictures.noindex/website`) predate the app's themes and the Mac's are not real windows, so none is used. A fresh brief for an app chat, with Linen and Sage of each and a `<picture>` plan for light and dark, is in the dispatch notes folder (`website-screenshots-brief.md`).

**Superseded on 2026-11-22** by the flip-through, whose pictures the owner asked for that day and which went up then (`CLAUDE.md`, "One script"); the note below is history. **On hold (the owner, 2026-11-18):** "Hold off on pushing screenshots until app is closer to 100% finished." A trial set of real pictures from the screenshots chat is built and kept on the local branch `screenshots-held` (commit 9ca2503: the eight JPEGs in `docs/pictures/`, Home swapped from drawings to pictures, a Linen and a Sage of each shown to match the theme). It is **not on `main` and not live**; the drawings stay on the site. Do not merge or push that branch until he says. When he does, the pictures are retaken first (the retake keeps the same file names; the brief is `docs-notes/website-screenshots-brief.md`), then merge `screenshots-held`, swap the files, look at every one, run `scripts/check.py`, and ask for his yes to the push. The branch's README has the longer note on how the pictures are shown.

**The pictures, retaken 2026-12-04** (the owner's picks that day: "Those 9", "All ten", "Phone shots on phones", "Run it now"). Home's flip-through has two rows, each in the ten looks (nine since 2026-12-14, Ember gone): five pictures of the Mac window (Home, the Budget sheet, Planner with a note open, the calendar's month and its year) shown from 45rem wide, and four of an iPhone (Home, the Budget sheet, Planner, the calendar's month) shown below it. They show the app as of its commit 45980335 (`main`, 2026-12-04), from a made-up household written by the app's own hosted test (`WebsiteHouseholdTests`, in a pictures-only copy of the app with its own bundle identifier) and taken by the app's `scripts/website-pictures/` (`docs/website-pictures.md` there). The Mac's are 1,600 by 1,000; the iPhone's are the App Store's largest portrait size, made 720 wide. Each is `docs/pictures/<device>-<n>-<screen>-<look>.jpg`, converted to sRGB and stripped, and was read before it went up: no price, no "LLC", no real person, no test warning, nothing the app has removed. Sage follows the device in the app (light is Linen), so the iPhone's Sage was taken with the simulator dark. To retake, run those scripts again with the same names; the iPad is not pictured.

**Retaken 2026-12-08** (the owner: make them "full of info", "organized, and with lots of data"), the same way, from the app's commit a7c8c002 with a branch of debug and test files only (`claude/website-pictures-1208`). The made-up household now starts on January 1 with a year behind it: fourteen bills, six accounts, sixteen categories in four groups, two paydays a month and a year of spending made from a fixed seed; weekly events, holidays, birthdays and trips across the year; reminders in eight lists with eight due today; six trackers marked since January; and a dozen notes. The Mac's nine, in order: Charts, Expenses, the calendar's month, Home, Everyday Checking's register, Planner's Reminders with a reminder open, a note, Trackers, and the year. The iPhone's seven: Charts, Home, the calendar, Reminders, Comparison, Expenses, and Notes. The Mac's were taken at 3,200 by 2,000 and made 1,600 wide; the iPhone's on the Pro Max simulator and made 720 wide.

**Retaken in Tide and Frost, live 2026-12-19** (the owner, 2026-12-18: the app keeps only those two themes, and its pictures are to be retaken in them; of the finished set, "Yes, use them"). The same 16 screens, each as `-tide` and `-frost`, 32 pictures from the app's commit b48512fc, three of them (the iPhone's calendar in Frost, the Mac's Expenses in both) from e7c2c1dc a day later, after two colour faults were fixed in the app. So those three show December 19 as today, or its figures, where the rest show the 18th. They replaced the stand-ins taken in the app's old Night and light Plain themes, which are in the git history. How the files are made, from the PNGs in `pictures-incoming/2026-12-18/`: `sips` matches each to sRGB, resizes it (Mac 1,600 wide and a `-1000` copy, iPhone 720 wide) and writes a JPEG at quality 82, then `scripts/strip-jpeg.py`:

```bash
sips -m "/System/Library/ColorSync/Profiles/sRGB Profile.icc" --resampleWidth 1600 -s format jpeg -s formatOptions 82 <picture.png> --out <picture.jpg>
python3 -I scripts/strip-jpeg.py <picture.jpg> docs/pictures/<name>.jpg
```

## The demo (allowed 2026-11-18, removed on the launch branch 2026-11-21)

On 2026-11-18 the owner allowed a working copy of the Mac window on Home, "Try the window", built by `docs/demo.js` (a second pinned script, with its styles and a Privacy paragraph). On 2026-11-21 he asked for that section to go ("Lets also get rid of the "try the window" section"). On the launch branch the section, `demo.js`, its styles (the `.sfd` rules), its pin and rules in `scripts/check.py`, and the Privacy paragraph are removed; `git log` holds them if he ever wants them back. **Capitals (2026-11-21):** the owner's "Lowercase, rounded" look of 2026-11-18 is half undone at his word ("Lets go back to regular grammar and formatting for capitalization"). Headings and the kicker are set as written, with regular capitals, and the rounded display face stays. The drawn wordmark in the header and footer is still lowercase, because it is a drawing of the name, not text.

## The theme picker

**Since 2026-12-19 there is no picker: one key, "theme", last in the bar of keys on every page, changes Tide for Frost and back** (`CLAUDE.md`, "One frame with p3rk5.com"). **Since 2026-12-18 the site has two themes, Tide (dark) and Frost (light)**, and until 2026-12-19 the picker's menu held those two (`CLAUDE.md`, "Two themes, and the dots move"). A page follows the device until one is picked. What follows is the history of the eight themes that went.

The owner asked for a light and dark switch on 2026-11-12, and chose a switch that remembers over keeping the pages free of any script. On 2026-11-18 he asked for the site to offer every theme the app has: "Make stonefold website have a toggle to be able to switch to any theme that is also in the app." `docs/theme.js` is that script, about a hundred lines, served from this site.

- **The eight themes** (nine until 2026-12-14, when Ember came off the site as it had come out of the app; the owner: "the website still has ember which needs removed") are the app's (`../StonefoldApp/Packages/ShellRules/Sources/ShellRules/LookThemes.swift`, read only): Sage, Linen, Night, Paper, Dusk, Clay and Plain, and Editor (2026-11-21, the owner's: dark slate with blue, orange, green and purple, as a code editor draws them; the app's own values, from its Editor theme, plus the site's hairline and band colours). Each theme's background, pane and accent are the app's own, turned into the site's roles in `docs/styles.css` (page, raised, text, link, fill, and a band for the encryption section). Sage and Linen are the site's old dark and light, so a first-time reader sees what they saw before. Body text and contrast were measured for every theme: 4.5 to 1 at least for words, 3 to 1 for the drawings' two accent colours.
- **The faces** are system font stacks only, matching the app's faces: System is the system sans, Rounded is `ui-rounded`, Serif is `ui-serif` (New York on Apple devices), Monospace is `ui-monospace` (SF Mono). Paper and Clay in serif, Dusk in rounded, Night and Plain in the system sans; Sage and Linen keep the site's own Iowan Old Style headings, as the app does for them (`booksHeadings`). Nothing is loaded from anyone else. **Headings (launch version, 2026-11-21)** are set in Stonefold Display, a font drawn from the wordmark's own letters: one 4 KB file in `docs/fonts/`, built by `scripts/build-font.py` from centerline skeletons (straight runs with rounded corners, stroked at the wordmark's weight with round ends), pinned in `scripts/check.py`. It covers the letters, figures and the usual punctuation; anything else falls back to the device's face.
- **Until someone picks a theme**, a page follows the device: Sage when it is dark, Linen when it is light. The script sets the page's theme as it loads, so there is no flash, and it follows the device if the device changes.
- **Picking one** saves one word, such as "sage" or "linen", in that browser's storage for this site, under the name `theme`. It is not a cookie and is never sent anywhere; the Privacy page says so. A reader who had saved "light" or "dark" with the old switch gets Linen or Sage.
- **Plain** is the app's "system's own colours": neutral colours that follow the device's light or dark setting, in the system sans.
- Without the script (blocked, or not loaded) the picker stays hidden and the page follows the device as Sage or Linen, from CSS alone.
- Every page's content-security rule allows scripts from this site only. `scripts/check.py` allows exactly one `<script src="/theme.js">`, one picker button and one button for each of the nine themes (no other), and pins the script's SHA-256, so any change to it has to be read and re-pinned on purpose.
- A new theme in the app is added by hand: its colours in `styles.css`, its button in each page, its name in `LOOKS` in `scripts/check.py` and in `theme.js`.

## The p3rk5 look (2026-12-18)

The owner asked for the site to match p3rk5.com, the maker's own site, so that readers know the two are related, and to use the new Tide and Frost themes for dark and light; shown three options, he said "build option 3", the closest. `CLAUDE.md`, "The p3rk5 look", is the full record. In short:

- p3rk5's logo, a stroke, then Stonefold's mark and name, at the head and the foot of every page.
- Tide (dark) and Frost (light) are what the site wears until a reader picks a theme, and are first of the picker's ten.
- Home is p3rk5.com's shape: glows and a grid of hex digits behind, the words on the left, the app in a window on the right with a small button for each picture. The buttons are links, so Home has no script but the theme picker.
- Tide and Frost showed Night's and Plain's pictures until their own went up on 2026-12-19.
- Where the sections below say "nine themes", "Sage or Linen" as the device's start, the flip-through or the heading font, the above holds.

**Later the same day, the terminal shape.** With p3rk5.com finished as one page that reads as a terminal, the owner asked for the site to be made more like it (`CLAUDE.md`, "The terminal shape"). In short: in Tide and Frost every word is in the device's code face; the head of every page is a prompt (p3rk5's logo, Stonefold's name, the page's word, a block cursor); a bar of small keys along the foot of the window holds the site's pages and, on Home, the theme picker; the footer is one small line; Home's pictures sit under a command line with no window round them; and the backdrop is a grid of dots. Nothing moves and no script was added. Where the list above says a window, hex digits or a stroke, this holds.

**That evening: two themes, and the dots move.** The owner asked for the site to keep only Tide and Frost, and for p3rk5.com's background. The other eight themes, their colours and their 175 pictures are gone. `docs/backdrop.js`, on every page, draws the dots on a canvas and lets the reader's pointer stir them: ripples on water in Tide, frosted glass rubbed clear in Frost; still for anyone who asks for less motion, and still dots from the stylesheet without it. It reaches no network and keeps nothing, `scripts/check.py` pins it, and the Privacy page describes it.

## The brand

The owner supplied the brand assets on 2026-11-12 (`stonefold-labs-brand-assets.zip`, made 2026-11-11): a mark, a full logo, and a palette of evergreen `#293B36`, sage `#A9B8A1`, warm ivory `#F2F0E8` and amber `#D5A96C`.

- **The mark** is in the header of every page, beside the name. Since 2026-11-18 the name there and in the footer is "Stonefold", the app's name, on the owner's word ("change Stonefold Labs at the top of the website to just Stonefold"); the company's full name stayed in the footer, the About section and the privacy page until 2026-12-02, and no page has it now; the page titles say "Stonefold" too ("Privacy · Stonefold"). Since 2026-11-18 it is the new one: eight evenly spaced stones in a square fold with an opening at the bottom, and no star (the owner: "company mark too", after picking it for the app's icon). The two files in `docs/brand/` are copies of the app's `docs/brand/stonefold-labs-mark-light.svg` (evergreen) and `…-dark.svg` (sage), commit 7285e11 of the logo chat, unchanged and 256 across; the pages draw the same eight stones inline, so that the stones take **the theme's own accent, as the app's icon for each theme does** (`../StonefoldApp/Packages/ShellRules/Sources/ShellRules/AppIcons.swift`: the stones are the theme's accent): Sage `#a9b8a1`, Linen `#1f5143`, Night `#3381fa`, Paper `#1f6f78`, Dusk `#c4a7f0`, Clay `#9e4426`, and for Plain (no accent in the app, so the site's own blue, as its buttons and links) `#0066cc` on a light device and `#2997ff` on a dark one. It is the `--mark` colour in `docs/styles.css`. Against each theme's header colour it measures at least 4.6 to 1 (Night and Plain in dark are the lowest; a picture's parts need 3). An `<img>` can't take a colour from the page, which is why it is inline. The earlier mark (stones, a ring and a star, moved to the middle on 2026-11-17) is in the git history.
- **The name is drawn, not typed** (2026-11-18). The owner found the serif name beside the mark "too plain" and picked draft A of three ("A · Gate"): lowercase "stonefold" drawn from the mark's own parts, one stroke weight with round ends like the stones, square bowls with rounded corners, and the fold's gate at the bottom of both o's. It is one inline `<svg class="wordmark">` in each `.brand` link (header and footer), `role="img"` with `aria-label="Stonefold"`, stroked in `currentColor`, so it takes each theme's text colour while the stones keep the accent. It no longer changes font with the theme. No font is involved, so no licence question. The drawing and the script that makes it are in `../StonefoldApp/docs/drafts/wordmark/` (stroke 23 on an x-height of 100); the app's logo chat adds it to the brand files. **The two o's are the mark's own stones (2026-11-21, the owner: "make the two o's in the stonefold match the stones logo with the dashes").** Each is the mark's eight stones, the same rectangles as the corner mark, at 0.57 so the mark is about as tall as the other round letters; they are drawn in the text colour with the rest of the name, not the accent. The draft's squared o with a gate at the bottom is in the git history, and the drawing in `../StonefoldApp/docs/drafts/wordmark/` still has it. **The header's name is stacked (2026-12-01, the owner's pick of three drafts: "Use 1").** Under the drawn "stonefold" sits "budget & planner", drawn from the same parts (the new letters a, p, r and a drawn "&"), stretched to exactly the name's width, stroke 26 at about 0.5 (so 13 against the name's 23), in the stones' colour (`.brand .wordmark .sub`, `var(--mark)`). The mark spans both lines: its square runs from the top of "stonefold" to the foot of the small line's letters. It is one `<svg class="wordmark stacked">` with `aria-label="Stonefold: Budget & Planner"`, in the header and, since the owner's "Yes, update it" the same day, in the link preview `docs/og.png` (1200×630, on `#1c2925`, drawn by `source/og.py` from Home's header, rendered with `source/render-srgb.swift`, then `scripts/strip-png.py`); the footer and the tab icon keep the plain name. The drafts, and the scripts that draw them (`source/make.py`, and `source/header.py` for the header's group), are in `../Stonefold/reports/2026-12-01-planner-lockups/`. A stacked "budget" was here from 2026-11-27 to 2026-11-28. **The name is just Stonefold again (2026-11-28).** For one day (2026-11-27) the header stacked a small "budget" under the name and `docs/og.png` showed that lockup; the owner then settled the name as plain Stonefold (the App Store title is "Stonefold: Budget & Planner"), so the header and `og.png` are back to the plain drawn name (both stacked again, over "budget & planner", since 2026-12-01: above). The stacked drafts are in `../Stonefold/reports/2026-11-27-budget-lockups/` and the git history.
- **Since 2026-12-19 the mark and the icons wear the app's new colours** (`CLAUDE.md`, "The logo matches the app's new icon"); the entry below is how they were before.
- **The tab icon** (`docs/favicon.svg`) is the evergreen mark on a warm ivory tile, so it shows on a dark tab bar too. The tile is the only thing added. The app's own `favicon.svg` turns sage in dark mode with a `<style>`; the site's rules allow no styles in a picture, so the tile does that job. The PNG and icon set (`favicon.ico`, `favicon-16.png`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` in `docs/`, and the bare mark at 16, 32, 180, 512 and 1024 pixels in `docs/brand/`) was added on 2026-11-18 at the owner's word ("add the PNG and icon set"). The app's `docs/brand/make-brand.swift` makes them; each goes through `scripts/strip-png.py`, which drops the Exif chunk the Mac's image library adds, and `scripts/check.py` now accepts `.png` and `.ico` only with nothing in them but the picture and its colour tag. Every page's head links `favicon.ico`, `favicon.svg` and `apple-touch-icon.png`. The tab icons (`favicon.ico` and the 16 and 32 PNGs) are the evergreen mark on the ivory tile, as is `favicon.svg`, so they read on a dark tab bar as well as a light one (the owner asked for this on 2026-11-18; the logo chat's bare-mark tab icons were hard to see on dark). They are drawn by a small script that is not in the repo (the stones are the app's numbers, the tile and the mark at 80% of it as in `favicon.svg`), so the PNGs carry only the picture and need no stripping. `icon-192.png` and `icon-512.png` are for a web app manifest, which the site doesn't have, so nothing uses them yet.
- **The colours** in `docs/styles.css` start from the palette (Sage and Linen are it; the other six themes are the app's). Text contrast was measured: at least 5.3 to 1 everywhere, 10 to 1 or more for body text. In the evergreen band on Home the text is ivory or a pale sage, measured at 6.3 to 1 or more. Amber appears as the thin stripe along the top of every page, in Sage and Linen.
- **A sibling of longlinelabs.com** (the owner, 2026-11-12: the two sites should look like companies made by the same person, without looking identical). Shared with Longline: the stripe along the top, the mark in its own corner at the top left with a rail below it that opens to show names (the owner, 2026-11-13, asking for the site to work like longlinelabs.com), a wordmark beside the mark (Stonefold's drawn from its own mark since 2026-11-18, where Longline's is serif), a short line above a large serif headline, a filled button, cards, hairlines between sections, a one-row footer. Stonefold's own: its mark, its greens and ivory, the four sections' signs standing on a stone wall in place of Longline's line of hooks, a rail that leads to the one app's sections where Longline's leads to its apps, an evergreen band for encryption, privacy and security, and no downloaded fonts. The rail opens with CSS alone, so it needs no second script. Longline's headings are set in Fraunces from Google; here they use a serif already on the reader's device (Iowan Old Style on Apple devices, which is also Longline's own fallback).
- **The full logo is not used, and is not in this repo.** It reads the full name of the company, which was dissolved on 2026-12-21, so it stays off the site. The mark and the drawn name do the job.
