#!/usr/bin/env python3
"""Checks the website before every commit. Standard library only; nothing to install.

    python3 -I scripts/check.py              check docs/
    python3 -I scripts/check.py --self-test  prove each rule can fail

It fails if a page could track a reader, load anything from another site, run any
script but the theme key's (docs/theme.js, pinned below) and, on the guide's pages only, its search (pinned
below), or say
something the house rules (../Stonefold/HOUSE-RULES.md §4) don't allow yet.
"""

import hashlib
import json
import re
import shutil
import sys
import tempfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "docs"

# Since 2026-12-02 (house rules decision 73) the app is sold under the owner's own name, not the company's,
# and the owner chose to name only himself, once, on the privacy page: the footer says "© 2026 p3rk5" (the name he
# publishes under, a link to p3rk5.com; it said "© 2026 Stonefold" until 2026-12-18) and
# the privacy page's last line names p3rk5 as the one who runs the website (his own name left out since 2026-12-21). No page names the company ("Stonefold Labs") or an LLC; the mail address
# support@stonefoldlabs.com still works but is not shown: since 2026-12-08 the site's address is support@stonefoldapp.com.
NO_COMPANY_NAME = r"\bStonefold Labs\b|\bL\.?L\.?C\b"

# The site's own address. Every page but the "not here" page carries a canonical link to its own address there (an old
# guide address to the guide), and sitemap.xml lists the pages (Batch 4 of the pre-launch
# review, 2026-11-24: "a new address" is found sooner with both).
ADDRESS = "https://stonefoldapp.com"

CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'"

# Apple's "Download on the App Store" badge (release day; the owner, 2026-12-23: "Yes, use the badge"): Apple's own black
# US English artwork, from toolbox.marketingtools.apple.com, which Apple says may not be changed. So its exact bytes are
# pinned, and its hidden title, which holds the word "download", is not read. It stands in Stonefold's section on Home,
# inside the one store link, and nowhere else, with Apple's own words as its alt text; and the line crediting Apple's
# trademarks, which Apple asks for with it, stands once in the same section. Both are written in p3rk5.com's repo, like
# the rest of that section. "App Store" and "download" are still refused everywhere else.
BADGE_FILE = "app-store-badge.svg"
BADGE_SHA256 = "a26fc5b38380272c92e9019a2eb8b45542a66814b3e2b203772db8904b9fb99f"
STORE_LINK = "https://apps.apple.com/app/id6840405495"
BADGE_TAG = (f'<a class="store" href="{STORE_LINK}" rel="noopener noreferrer">'
             f'<img fetchpriority="high" decoding="sync" src="/{BADGE_FILE}" width="132" height="44" alt="Download on the App Store"></a>')
CREDIT = ('<p class="credit">Apple, the Apple logo, App Store, Face ID, iCloud, iCloud Keychain, iPad, '
          'iPadOS, iPhone, Mac, macOS, Swift, Touch ID, and Xcode are trademarks of Apple Inc., registered in the U.S. and other countries and regions.</p>')

# The one font file (the owner, 2026-11-21: "Draw our own heading font from the logo"): Stonefold Display, drawn from the
# wordmark's own letters (scripts/build-font.py makes it), served from this site, and the only font file there is. Its
# exact contents are pinned here like theme.js's: rebuild it, look at it, then put its SHA-256 here
# (shasum -a 256 docs/fonts/stonefold-display.woff2). The CSP's font-src 'self' is the one loosening, for this file.
FONT_FILE = "fonts/stonefold-display.woff2"
FONT_SHA256 = "0ef56dda3ff383098785cfd11e1c1853f3771baaacc1df472fcea3c9cb08dfdb"
FONT_FACE = """@font-face {
  font-family: "Stonefold Display";
  src: url("/fonts/stonefold-display.woff2") format("woff2");
  font-display: swap;
}"""

# The site's first script: the theme key's, once the theme picker's (the owner, 2026-11-12 for the light and dark switch; 2026-11-18 for
# every theme the app has). Its exact contents are pinned here, so a change to it is always a decision:
# read the new file, then put its SHA-256 here (shasum -a 256 docs/theme.js).
THEME_JS = "/theme.js"
THEME_JS_SHA256 = "a9fc64a2a6b3bb51d5ec3db848c803f3453bf44ee06c66ce57a6358904bbaed5"
# The moving dots behind every page (the owner, 2026-12-18: "can you add the background affect like on p3rk5.com?"):
# a script on every page that makes one canvas and draws on it, the dots stirred by the reader's pointer as on
# p3rk5.com. It is pinned like theme.js, and may reach no network, keep nothing, and make nothing but a canvas.
BACKDROP_JS = "/backdrop.js"
BACKDROP_JS_SHA256 = "e20b0500b11349d3837e36cb94f5c077dedb59c6586f5e5e1c200af1c2cc3f0a"
PAGE_SCRIPTS = [THEME_JS, BACKDROP_JS]
# What keeps Home's look and the other pages' the same (2026-12-27, when Home became p3rk5.com's page with
# Stonefold printed on it). That page keeps nothing, so this script of our own reads the word
# theme.js keeps and writes it when the reader changes the look on Home. It is on Home and nowhere else, pinned like
# theme.js, and may keep that one word and nothing more. (The headline's word unscrambled by docs/headline.js until
# then; the page's own script does it now, and that file is gone.)
LOOK_JS = "/look.js"
LOOK_JS_SHA256 = "1e299b0efb8f28b841d87279a49bfd3a6f90509c348828ee6e811380d5f8283c"
# The cursor's blink in the stylesheet (the owner, the same message: "can you make the cursor thing after stonefold blink
# like on p3rk5.com?"), word for word, with its stop for anyone who asks for less motion. Any animation but this
# and PULSE is refused.
BLINK = """.cur {
  animation: blink 1.1s steps(1, end) infinite;
}

@keyframes blink {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .cur { animation: none; }
}"""
# The pulse of the dot by the price (the owner, 2026-12-19: "can you make this green dot pulse like it does on
# p3rk5.com?"), word for word, with its stop for anyone who asks for less motion.
PULSE = """.counts .dot {
  animation: pulse 2.4s ease-out infinite;
}

@keyframes pulse {
  0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--a2) 55%, transparent); }
  70%, 100% { box-shadow: 0 0 0 0.5625rem transparent; }
}

@media (prefers-reduced-motion: reduce) {
  .counts .dot { animation: none; }
}"""
# The guide's search (the owner, 2026-11-21: "Yes, build search"): a second script and its data file, on the guide's
# pages only. The script is pinned like theme.js, and may do no more than make a box, read the index and list links; the
# index is checked against the pages it holds, word for word, so it can never say what a page doesn't.
SEARCH_JS = "/guide/search.js"
SEARCH_INDEX_JS = "/guide/search-index.js"
SEARCH_JS_SHA256 = "0511aeac8705c93e50d78b298f78d2af5bf79996b8454b30ddcfdcdbecb4074e"
GUIDE_SCRIPTS = PAGE_SCRIPTS + [SEARCH_INDEX_JS, SEARCH_JS]
# The Questions page had a search of its own (2026-11-22) until the owner had Questions and How it works folded into the
# guide (2026-11-25: "Can we combine questions into guide ..."); the guide's one search now finds them too.
# Home had a fourth script, flip.js, the tilting row of pictures (the owner, 2026-11-22: "Tilting, like iTunes"). It went
# on 2026-12-18 with the p3rk5 look (the owner: "build option 3"): the pictures now stand in one window, and its small
# buttons are plain links to each picture's own place on the page, so Home loads the theme picker and nothing else.
# Pages that became sections of Home on 2026-11-25; their old addresses forward to /#<name>.
OLD_PAGES = {("how-it-works",), ("why",), ("price",), ("about",), ("questions",)}
# Old pages whose words became chapters of the guide (the owner, 2026-11-25: "Can we combine questions into guide and can
# we combine the how it works info into the guide/questions?"); their addresses forward to /guide/#<name>.
MOVED_TO_GUIDE = {"how-it-works", "questions"}
# An old page whose section has since left Home too (About, the owner, 2026-11-25: "get rid of this"): its address
# leads to the top of Home.
GONE_SECTIONS = {"about", "why"}  # Why Stonefold went too, the same day ("remove this section")
ALLOWED_SCRIPTS = set(GUIDE_SCRIPTS)
# The theme key (the owner, 2026-12-19, to the plan that matched this site's frame to p3rk5.com's: "Build website
# preview"). The site has two themes, Tide and Frost, since 2026-12-18 ("we are just going to have tide and frost as
# themes from here on out"), so the picker, one button that opened a menu with a button for each theme, on Home only
# since 2026-11-22, became one plain key that changes one theme for the other, as p3rk5.com's "theme" key does. It is
# the last key of the bar on every page a person reads, and the only button a page may hold. An old address that only
# sends a reader on has no key.
THEME_KEY = "theme-toggle"
SUPPORT = "mailto:support@stonefoldapp.com"

# Home is p3rk5.com's page, with Stonefold printed below its list (the owner, 2026-12-27: "the sites still look
# different. They need to look the same", then "Same top, Stonefold below"). Choosing Stonefold on p3rk5.com comes to Home, which then draws that page again
# just as it was, so that only the address changes (since 2026-12-26); choosing anything else on it goes back. It is
# not written here: p3rk5.com's own repo makes it (python3 check.py --write-copy <this docs folder>), all but the lines
# from its title to its canonical link, which are written here and left as they are. Its stylesheet and scripts are in
# docs/p3rk5/, with the same page once more, for links made before Home was that page: opened there with nothing
# to draw, it leads to Home. So Home and that folder are held to rules of their own, in check_home and check_copy,
# instead of a page's. Every file is pinned: after p3rk5.com's page changes, write it again, read the difference, and
# put the new SHA-256s here (shasum -a 256 docs/p3rk5/*). Home itself needs no pin: it must be the pinned page, word
# for word, but for those lines and the one script above. scripts/check-live.sh compares the scripts with p3rk5.com's.
COPY = "p3rk5"
COPY_SHA256 = {
    "index.html": "92b901b73f8a14fafbc3d3eb1a14074e07bb27f88e0533e4b5723de144a9839a",
    "styles.css": "cf29dd5543cdd1554741e3b2af870ab7819fec127e4d1189b888a189ae65eaf8",
    "script.js": "5c07ebb11fd8499d3b29a7e690dfe71f771e57f8dc9a5c763161199ddb9dd33f",
    "early.js": "a96379458bdab60340c74299b6111547a003aaa805cd37149464e16c9d4e6cc4",
    "name.svg": "5fdf05b36d458cfb40c5290f663588dac7b4b029b1c33ae1dea7e3874374292d",
}

# Every link that leaves the site is listed here, so a new one is a decision.
OUTSIDE_LINKS = {
    "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement",
    # Questions (the owner's yes of 2026-11-24 to the buyers' answers, Batch 4): Apple's page on iCloud's encryption,
    # quoted beside the comparison with Apple's apps, and where Apple takes refund requests, with its page on them.
    "https://support.apple.com/en-us/102651",
    "https://support.apple.com/en-us/118223",
    "https://reportaproblem.apple.com/",
    # Every footer's "© 2026 p3rk5" links to the page listing the owner's projects (2026-12-18).
    "https://p3rk5.com",
}

# The only files that may be published. A .jpg is a picture of the app (the owner, 2026-11-13),
# and lives only under /pictures/. There are none until the app's own pictures are made.
# .png and .ico are the company's mark as pictures (the owner, 2026-11-18: "add the PNG and icon set"): the tab icon,
# the home-screen icon and the mark at a few sizes, from the app's docs/brand, with nothing but the picture in them.
ALLOWED_FILES = {".html", ".css", ".svg", ".txt", ".js", ".jpg", ".png", ".ico", ".woff2", ".xml"}
SCREENSHOTS = "/pictures/"
ALLOWED_NAMES = {"CNAME", ".nojekyll"}

FORBIDDEN_TAGS = {
    "iframe", "frame", "object", "embed", "form", "input", "textarea",
    "select", "video", "audio", "track", "canvas", "base", "style", "noscript",
}

# House rules §4. Each entry: (pattern, why). Matched against the words a reader sees
# and the page's title and description, without regard to case.
NOT_YET = [
    # May never be claimed.
    (r"never leaves?", "house rules §4: 'never leaves your device' is false once sync is on"),
    (r"apple can.?t see", "house rules §4: may not be claimed"),
    (r"bank.level|military.grade|unhackable|100 ?% secure|audited|anonymous", "house rules §4: may not be claimed"),
    # "Recovery sheet" is the app's own name for the page a person prints (SPEC §4); nothing else may start "recover".
    (r"\brecover(?!y sheet)|\breset\b|\brestore", "house rules §4: nothing may suggest we can recover what a person lost"),
    (r"\bonly you\b", "house rules §4: by default anyone who can unlock the device can open the app"),
    (r"secure enclave|secure hardware", "SPEC §4: no claim about the device's hardware until builds are signed"),
    (r"free updates|lifetime|forever", "house rules §4: may not be claimed"),
    # Sharing is allowed only after it ships, and the privacy label's words only once it is live.
    # (Launch branch, 2026-11-21: the sync wording is allowed here, because sync ships with the app, with the claims
    # SPEC §6 lets it make: end-to-end encrypted, only your devices hold the key, through your own iCloud, no servers of ours.
    # The owner lifted SPEC §6's "after sync ships" limit for his review of the site, 2026-11-21: "Please make the launch day
    # website live so that it can be reviewed." The app came out, with sync, on 2026-12-29.)
    # Apple's own two feature names, written as Apple writes them, are let through (2026-12-29, launch day: the store page
    # lists Family Sharing, and the guide's family answer says so).
    (r"(?<!(?-i:Family ))(?<!(?-i:Purchase ))\bsharing\b", "house rules §4: sharing wording waits until it ships"),
    (r"data not collected", "the store's label is live since 2026-12-29; saying so on a page is the owner's to add"),
    # The app came out on 2026-12-29. The store is named by Apple's badge and its credit line on Home, and nowhere else.
    (r"download|available (on|now|in|for)|app store|testflight|\bbuy\b|\bget it\b|pre.?order|coming soon", "only Apple's badge and its credit line, on Home, name the store"),
    # The one price is the owner's, 2026-11-25 ("Yes, $29.99", after the price research; $24.99 from 2026-11-18 until then):
    # $29.99, paid once, for iPhone, iPad and Mac together.
    (r"\$(?!29\.99(?!\d))\s?\d|[€£]\s?\d", "no price on the site but the owner's one: $29.99"),
    # Apple's page of which iPhones run iOS 26 has not been read in full (SPEC §7).
    (r"iphone (\d|se\b|air\b|pro\b)|macbook|\bimac\b|mac (mini|pro|studio)", "no iPhone or Mac is named by model"),
    # The five apps' names went with the five apps (the owner, 2026-11-13). The app is Stonefold. The plain word
    # "bellwether", the sheep the rest of the flock follows, may be written in lower case (the owner, 2026-11-22: "use
    # bellwether", for the story in About); "Bellwether" as a name, and Bellwether Budget, may not.
    (r"(?-i:Bellwether)|bellwether budget|teasel|croft", "a retired name: the app is Stonefold"),
]

# The game inside the app is named on the site only by the owner's own line (house rules §11).
FLOCK_LINE = "There is a small flock in here somewhere."


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.problems = []
        self.words = []
        self.links = []
        self.pictures = []
        self.scripts = 0
        self.script_srcs = []
        self.refresh = None
        self.canonical = None
        self.canonicals = 0
        self.buttons = 0
        self._in_script = False
        self.ids = set()
        self.headings = []
        self.h1 = 0
        self.lang = None
        self.title = ""
        self.description = None
        self.csp = None
        self.viewport = False
        self.referrer = None
        self.landmarks = set()
        self._in_title = False
        self._in_head = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in FORBIDDEN_TAGS:
            self.problems.append(f"<{tag}> is not allowed")
        for name, value in attrs:
            if name.startswith("on"):
                self.problems.append(f"<{tag} {name}=…>: no event handlers")
            if name == "style":
                self.problems.append(f"<{tag} style=…>: no inline styles")
            if name in ("poster", "data", "action", "background", "ping"):
                self.problems.append(f"<{tag} {name}=…>: nothing is loaded or posted")
            if name in ("src", "srcset") and (tag, name) not in (("img", "src"), ("img", "srcset"), ("source", "srcset"), ("script", "src")):
                self.problems.append(f"<{tag} {name}=…>: nothing is loaded or posted")
        if "id" in a:
            self.ids.add(a["id"])
        if tag == "html":
            self.lang = a.get("lang")
        elif tag == "head":
            self._in_head = True
        elif tag == "title":
            self._in_title = True
        elif tag == "meta":
            name = (a.get("name") or "").lower()
            equiv = (a.get("http-equiv") or "").lower()
            if equiv == "content-security-policy":
                self.csp = a.get("content")
            elif equiv == "refresh":
                self.refresh = a.get("content") or ""
            elif equiv:
                self.problems.append(f"<meta http-equiv={equiv}> is not allowed")
            if name == "description":
                self.description = a.get("content") or ""
            if name == "viewport":
                self.viewport = True
            if name == "referrer":
                self.referrer = a.get("content")
        elif tag == "link":
            rel = (a.get("rel") or "").lower()
            href = a.get("href") or ""
            if rel == "canonical":
                self.canonical = href
                self.canonicals += 1
                # Written in full, with the site's address; checked as the page it names.
                if href.startswith(ADDRESS + "/"):
                    href = href[len(ADDRESS):]
            elif rel not in ("stylesheet", "icon", "apple-touch-icon"):
                self.problems.append(f"<link rel={rel!r}>: only the stylesheet and the icons")
            if not href.startswith("/") or href.startswith("//"):
                self.problems.append(f"<link href={href!r}>: must be a file of this site")
            else:
                self.links.append((href, a))
        elif tag == "script":
            # Only the switch, loaded from this site, with nothing written inside the tag.
            self._in_script = True
            self.scripts += 1
            self.script_srcs.append(a.get("src"))
            if attrs != [("src", a.get("src"))] or a.get("src") not in ALLOWED_SCRIPTS:
                self.problems.append(f"<script>: the only scripts are <script src=\"{THEME_JS}\"></script>, <script src=\"{BACKDROP_JS}\"></script>, and, on the guide's pages, its search")
        elif tag == "button":
            self.buttons += 1
            if a.get("id") != THEME_KEY:
                self.problems.append(f"<button>: the only button is the theme key, <button id={THEME_KEY}>")
            else:
                if a.get("type") != "button" or not a.get("aria-label"):
                    self.problems.append(f"<button id={THEME_KEY}> needs type=button and an aria-label")
                if "hidden" not in a:
                    self.problems.append("the theme key must start hidden, so it is never a dead button without the script")
        elif tag in ("img", "source"):
            # The company's mark, from this site only. One file per picture: no lists, no sizes.
            file = a.get("src" if tag == "img" else "srcset") or ""
            if not file.startswith("/") or file.startswith("//") or " " in file or "," in file:
                self.problems.append(f"<{tag}> {file!r}: a picture must be one file of this site")
            else:
                self.pictures.append(file)
            # A smaller copy of a picture of the app may be offered (the owner, 2026-12-15, item 4: "a smaller size
            # offered"): an img's srcset lists files of this site only, each with a width like "1000w", and nothing else.
            if tag == "img" and a.get("srcset"):
                for entry in a["srcset"].split(","):
                    parts = entry.split()
                    if len(parts) != 2 or not re.fullmatch(r"/pictures/[\w.-]+\.jpg", parts[0]) or not re.fullmatch(r"\d+w", parts[1]):
                        self.problems.append(f"<img srcset> {entry.strip()!r}: only files under {SCREENSHOTS} with a width, like \"/pictures/a.jpg 1000w\"")
                    else:
                        self.pictures.append(parts[0])
            if tag == "img" and "alt" not in a:
                self.problems.append("<img> without alt")
            if tag == "img" and not (a.get("width") and a.get("height")):
                self.problems.append("<img> without width and height (the page would jump as it loads)")
            if tag == "source" and not a.get("media"):
                self.problems.append("<source> without media")
        elif tag == "a":
            if "href" not in a:
                self.problems.append("<a> without href")
            else:
                self.links.append((a["href"], a))
        elif tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.headings.append(int(tag[1]))
            if tag == "h1":
                self.h1 += 1
        if tag in ("header", "main", "footer", "nav"):
            self.landmarks.add(tag)

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        elif tag == "script":
            self._in_script = False
        elif tag == "head":
            self._in_head = False

    def handle_data(self, data):
        if self._in_script:
            if data.strip():
                self.problems.append("a script written into the page")
            return
        if self._in_title:
            self.title += data
        if not self._in_head or self._in_title:
            self.words.append(data)

    def handle_comment(self, data):
        self.problems.append("an HTML comment (published pages carry none)")


def resolves(site, href):
    path = href.split("#", 1)[0].split("?", 1)[0]
    target = site / path.lstrip("/")
    if path.endswith("/"):
        target = target / "index.html"
    return target.is_file()


def check_words(text, a_page=True):
    problems = []
    flat = " ".join(text.replace("’", "'").split())
    if re.search(r"small flock", flat.replace(FLOCK_LINE, ""), re.IGNORECASE):
        problems.append(f"names the game: it is mentioned only by the line {FLOCK_LINE!r}")
    for pattern, why in NOT_YET:
        found = re.search(pattern, flat, re.IGNORECASE)
        if found:
            problems.append(f"says {found.group(0)!r}: {why}")
    # Pages only: the supplied artwork in docs/brand/ keeps its own title, and no page shows it.
    found = a_page and re.search(NO_COMPANY_NAME, flat, re.IGNORECASE)
    if found:
        problems.append(f"says {found.group(0)!r}: the site names no company (decision 73)")
    if a_page and "© 2026 p3rk5" not in flat:
        problems.append("the page doesn't carry the footer's '© 2026 p3rk5'")
    return problems


_IDS = {}


def ids_of(site, path):
    """The ids on a page of this site (by its address), for a link to a place in it."""
    target = site / path.lstrip("/")
    target = target / "index.html" if path.endswith("/") else target
    key = str(target)
    if key not in _IDS:
        found = set()
        if target.is_file():
            page = Page()
            page.feed(target.read_text(encoding="utf-8"))
            found = page.ids
        _IDS[key] = found
    return _IDS[key]


def own_path(parts):
    """A page's address on the site: docs/price/index.html is /price/, docs/index.html is /."""
    return "/" + "".join(part + "/" for part in parts[:-1])


def sitemap_text(site):
    """sitemap.xml as the pages make it: every page a person reads, and not an old address that sends elsewhere or the
    "not here" page. No dates, so it never goes stale."""
    paths = []
    for file in sorted(site.rglob("*.html")):
        parts = file.relative_to(site).parts
        if parts[:1] == (COPY,) or file.name != "index.html" or (parts[:1] == ("guide",) and len(parts) == 4) or parts[:1] in OLD_PAGES:
            continue
        paths.append(own_path(parts))
    paths.sort(key=lambda path: (path != "/", path))
    rows = "".join(f"<url><loc>{ADDRESS}{path}</loc></url>\n" for path in paths)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + rows + "</urlset>\n")


def check_sitemap(site, file):
    if file.relative_to(site).parts != ("sitemap.xml",):
        return ["the only .xml file is sitemap.xml, at the top of the site"]
    if file.read_text(encoding="utf-8") != sitemap_text(site):
        return ["it is not the site's pages: rebuild it with python3 -I scripts/check.py --sitemap"]
    return []


def check_page(site, file):
    page = Page()
    raw = file.read_text(encoding="utf-8")
    page.feed(raw)
    page.close()
    problems = list(page.problems)

    if not raw.lower().startswith("<!doctype html>"):
        problems.append("doesn't start with <!doctype html>")
    if page.lang != "en":
        problems.append("<html lang=\"en\"> is missing")
    if page.csp != CSP:
        problems.append("the content-security rule is missing or changed")
    if page.referrer != "no-referrer":
        problems.append("<meta name=referrer content=no-referrer> is missing")
    if not page.viewport:
        problems.append("the viewport line is missing (the page won't fit a phone)")
    if not page.title.strip():
        problems.append("no <title>")
    if not page.description:
        problems.append("no description")
    parts = file.relative_to(site).parts
    # The guide is one long page, guide/index.html, which has the search; an old address of a topic, guide/<section>/<topic>/, is a tiny
    # page that sends to the topic's place on it, with a meta refresh of 0 and a canonical link, and no search.
    stub = parts[:1] == ("guide",) and len(parts) == 4
    # How it works, Why Stonefold, Price and About became sections of Home (the owner, 2026-11-25: "Yes, build it"); each old
    # address is a tiny page that sends to its section, like an old guide address. About's section was taken out the same
    # day, so its address sends to Home itself (GONE_SECTIONS).
    old_page = len(parts) == 2 and parts[:1] in OLD_PAGES
    in_guide = parts[:1] == ("guide",) and not stub
    # The theme key is on every page a person reads, once (THEME_KEY above). A page that only sends a reader on has none.
    # Every page loads theme.js, so the theme chosen on one is worn on all.
    expected = GUIDE_SCRIPTS if in_guide else PAGE_SCRIPTS
    if page.script_srcs != expected:
        problems.append(f"scripts {page.script_srcs}; a page loads the theme script and the backdrop, in that order, then the guide's page its search")
    if (stub or old_page) and page.buttons:
        problems.append("an old address that only sends a reader on has no theme key")
    if not (stub or old_page) and page.buttons != 1:
        problems.append(f"{page.buttons} buttons; a page has the theme key, once, and no other button")
    if in_guide != ("guide-search" in page.ids):
        problems.append("the guide's page, and only it, holds the search box's place (id guide-search)")
    if stub:
        target = f"/guide/#{parts[1]}-{parts[2]}"
        if page.refresh != f"0; url={target}":
            problems.append(f"an old guide address sends to {target} with <meta http-equiv=refresh content=\"0; url={target}\">")
        if page.canonical != ADDRESS + "/guide/":
            problems.append(f"an old guide address has <link rel=canonical href=\"{ADDRESS}/guide/\">")
        if f"{parts[1]}-{parts[2]}" not in ids_of(site, "/guide/"):
            problems.append(f"{target}: the guide has no such topic")
    elif old_page and parts[0] in MOVED_TO_GUIDE:
        target = f"/guide/#{parts[0]}"
        if page.refresh != f"0; url={target}":
            problems.append(f"an old page's address sends to {target} with <meta http-equiv=refresh content=\"0; url={target}\">")
        if page.canonical != ADDRESS + "/guide/":
            problems.append(f"an old page's address has <link rel=canonical href=\"{ADDRESS}/guide/\">")
        if parts[0] not in ids_of(site, "/guide/"):
            problems.append(f"{target}: the guide has no such chapter")
    elif old_page:
        gone = parts[0] in GONE_SECTIONS
        target = "/" if gone else f"/#{parts[0]}"
        if page.refresh != f"0; url={target}":
            problems.append(f"an old page's address sends to {target} with <meta http-equiv=refresh content=\"0; url={target}\">")
        if page.canonical != ADDRESS + "/":
            problems.append(f"an old page's address has <link rel=canonical href=\"{ADDRESS}/\">")
        if gone == (parts[0] in ids_of(site, "/")):
            problems.append(f"{parts[0]}: Home has no such section" if not gone else f"{parts[0]}: the section is back on Home, so take it out of GONE_SECTIONS")
    else:
        if page.refresh is not None:
            problems.append("only an old guide or page address may carry a meta refresh")
        if parts == ("404.html",):
            if page.canonical is not None:
                problems.append("the \"not here\" page has no canonical link: it is shown at any address")
        elif page.canonical != ADDRESS + own_path(parts):
            problems.append(f"no <link rel=canonical href=\"{ADDRESS + own_path(parts)}\">: every page names its own address")
    if page.canonicals > 1:
        problems.append("more than one canonical link")
    if page.h1 != 1:
        problems.append(f"{page.h1} <h1> headings; a page has exactly one")
    for before, after in zip(page.headings, page.headings[1:]):
        if after > before + 1:
            problems.append(f"a heading jumps from h{before} to h{after}")
    for landmark in ("header", "nav", "main", "footer"):
        if landmark not in page.landmarks:
            problems.append(f"no <{landmark}>")

    if STORE_LINK in raw or BADGE_FILE in raw:
        problems.append("the App Store link and Apple's badge stand on Home only")

    for href, attrs in page.links:
        if href.startswith("mailto:"):
            if href != SUPPORT:
                problems.append(f"{href}: the only address is {SUPPORT[7:]}")
        elif href.startswith("#"):
            if href[1:] not in page.ids:
                problems.append(f"{href}: no such place on the page")
        elif href.startswith("/") and not href.startswith("//"):
            if not resolves(site, href):
                problems.append(f"{href}: the link goes nowhere")
            elif "#" in href and href.split("#", 1)[1] and href.split("#", 1)[1] not in ids_of(site, href.split("#", 1)[0]):
                problems.append(f"{href}: no such place on that page")
        elif href in OUTSIDE_LINKS:
            if "noreferrer" not in (attrs.get("rel") or ""):
                problems.append(f"{href}: an outside link needs rel=\"noreferrer\"")
        else:
            problems.append(f"{href}: not a page of this site, and not on the list of outside links")

    for file in page.pictures:
        screenshot = file.endswith(".jpg") and file.startswith(SCREENSHOTS)
        if not resolves(site, file) or not (file.endswith(".svg") or screenshot):
            problems.append(f"{file}: the picture is missing, or isn't an .svg of this site or a screenshot under {SCREENSHOTS}")

    problems += check_words(" ".join(page.words) + " " + (page.description or ""))
    return problems


def check_css(file):
    css = file.read_text(encoding="utf-8").replace(FONT_FACE, "", 1).replace(BLINK, "", 1).replace(PULSE, "", 1)
    problems = []
    for pattern, why in [
        (r"@import", "no imports"),
        (r"@font-face", "no web fonts"),
        (r"url\(", "nothing is loaded from a stylesheet"),
        (r"https?:|//[a-z]", "no addresses in the stylesheet"),
        (r"expression\(|behavior:", "no scripted styles"),
        (r"animation|transition|@keyframes", "no motion but the cursor's blink and the dot's pulse, as BLINK and PULSE have them"),
    ]:
        if re.search(pattern, re.sub(r"/\*.*?\*/", "", css, flags=re.S), re.IGNORECASE):
            problems.append(why)
    return problems


def check_js(site, file):
    name = "/" + str(file.relative_to(site))
    if name == SEARCH_JS:
        return check_search_js(file)
    if name == SEARCH_INDEX_JS:
        return check_search_index(site, file)
    if name == BACKDROP_JS:
        return check_backdrop_js(file)
    if name == LOOK_JS:
        return check_look_js(file)
    if name != THEME_JS:
        return ["the only scripts are the theme key's, the backdrop, Home's look, the guide's search and its index"]
    js = file.read_bytes()
    problems = []
    if hashlib.sha256(js).hexdigest() != THEME_JS_SHA256:
        problems.append("it changed. Read it, and if it is right, put its new SHA-256 in scripts/check.py")
    for pattern, why in [
        (rb"fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.src\b|\.href\b|location|navigator|import|https?:", "it may not reach the network"),
        (rb"cookie|indexedDB|sessionStorage|caches", "it may keep nothing but the one word in localStorage"),
        (rb"eval|Function\(|innerHTML|createElement|document\.write|setTimeout|setInterval", "it may not make or run code"),
    ]:
        if re.search(pattern, js):
            problems.append(why)
    if set(re.findall(rb"localStorage\.\w+Item\(\s*\"([^\"]*)\"", js)) - {b"theme"}:
        problems.append("it may remember only \"theme\"")
    return problems


def check_backdrop_js(file):
    js = file.read_bytes()
    problems = []
    if hashlib.sha256(js).hexdigest() != BACKDROP_JS_SHA256:
        problems.append("it changed. Read it, and if it is right, put its new SHA-256 in scripts/check.py")
    for pattern, why in [
        (rb"fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.src\b|\.href\b|location|navigator|import|https?:|toDataURL|toBlob", "it may not reach the network or hand its drawing on"),
        (rb"cookie|localStorage|sessionStorage|indexedDB|caches", "it may keep nothing"),
        (rb"eval|Function\(|innerHTML|outerHTML|insertAdjacentHTML|document\.write|setTimeout|setInterval", "it may not make or run code"),
    ]:
        if re.search(pattern, js):
            problems.append(why)
    made = re.findall(rb"createElement\(([^)]*)\)", js)
    if any(m != b'"canvas"' for m in made):
        problems.append("it may make only a canvas")
    if set(re.findall(rb"setAttribute\(\s*\"([^\"]*)\"", js)) - {b"aria-hidden"}:
        problems.append("it may set only aria-hidden, on its canvas")
    return problems


def check_look_js(file):
    js = file.read_bytes()
    problems = []
    if hashlib.sha256(js).hexdigest() != LOOK_JS_SHA256:
        problems.append("it changed. Read it, and if it is right, put its new SHA-256 in scripts/check.py")
    # It asks the browser one thing: whether the reader has pressed or typed anything on this page yet.
    js = js.replace(b"window.navigator.userActivation", b"")
    for pattern, why in [
        (rb"fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.src\b|\.href\b|location|navigator|import|https?:", "it may not reach the network"),
        (rb"cookie|indexedDB|sessionStorage|caches", "it may keep nothing but the one word in localStorage"),
        (rb"eval|Function\(|innerHTML|outerHTML|insertAdjacentHTML|createElement|document\.write|setTimeout|setInterval", "it may not make or run code"),
    ]:
        if re.search(pattern, js):
            problems.append(why)
    if len(re.findall(rb"localStorage", js)) != len(re.findall(rb"localStorage\.(?:get|set)Item\(\"theme\"", js)):
        problems.append("it may remember only \"theme\"")
    if set(re.findall(rb"setAttribute\(\s*\"([^\"]*)\"", js)) - {b"data-theme"}:
        problems.append("it may set only the look")
    return problems


def check_search_js(file):
    js = file.read_bytes()
    problems = []
    if hashlib.sha256(js).hexdigest() != SEARCH_JS_SHA256:
        problems.append("it changed. Read it, and if it is right, put its new SHA-256 in scripts/check.py")
    for pattern, why in [
        (rb"fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.src\b|\.href\b|location|navigator|import|https?:", "it may not reach the network"),
        (rb"cookie|localStorage|sessionStorage|indexedDB|caches", "it may keep nothing"),
        (rb"eval|Function\(|innerHTML|outerHTML|insertAdjacentHTML|document\.write|setTimeout|setInterval", "it may not make or run code"),
    ]:
        if re.search(pattern, js):
            problems.append(why)
    made = re.findall(rb"createElement\(([^)]*)\)", js)
    if any(m.strip(b'"') not in {b"input", b"p", b"ul", b"li", b"a", b"span", b"mark"} or not m.startswith(b'"') for m in made):
        problems.append("it may make only a box, a line, a list and its links")
    if set(re.findall(rb"setAttribute\(\s*\"([^\"]*)\"", js)) - {b"href", b"aria-label", b"autocomplete", b"spellcheck", b"role", b"aria-current"}:
        problems.append("it may set only an address on a link, the box's own labels and the mark on the list's current row")
    return problems


# The guide's search index, read with the same rules the builder uses: for each topic of the guide's one page, in its order, its place
# (/guide/#section-topic), title (the topic's h3), section (the h2 of class sec before it) and the words under it (not a nav, a picture or a
# script). The builder is in the chat's scratchpad, not here, so this is its second reading: they must agree.
_VOID = {"br", "hr", "img", "input", "link", "meta", "source", "area", "base", "col", "embed", "param", "track", "wbr"}
_SKIP = {"nav", "svg", "script"}


class _Topics(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.skipping = [], 0
        self.group, self.in_group = "", False
        self.topics, self.cur, self.in_title = [], None, False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get("class") or "").split()
        if tag in _VOID:
            return
        root = tag in _SKIP
        self.stack.append((tag, root, tag == "section" and "topic" in cls))
        if root:
            self.skipping += 1
        if tag == "h2" and "sec" in cls:
            self.group, self.in_group = "", True
        if tag == "section" and "topic" in cls:
            self.cur = {"id": a.get("id", ""), "g": "", "t": "", "x": []}
            self.topics.append(self.cur)
        if tag == "h3" and self.cur is not None and not self.cur["t"] and not self.in_title:
            self.in_title = True

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag in _VOID:
            return
        while self.stack:
            t, root, is_topic = self.stack.pop()
            if root:
                self.skipping -= 1
            if is_topic:
                self.cur = None
            if t == "h2":
                self.in_group = False
            if t == "h3":
                self.in_title = False
            if t == tag:
                break

    def handle_data(self, data):
        if self.in_group and not self.skipping:
            self.group += data
        if self.cur is not None and not self.skipping:
            if not self.cur["g"]:
                self.cur["g"] = _words(self.group)
            if self.in_title:
                self.cur["t"] += data
            else:
                self.cur["x"].append(data)


def _plain(source):
    """The page as the words say it: the logo's <span class="wm"> around the name is only how it is set, and so is
    the colour a part's name wears (<span class="part-budget"> and the other three)."""
    source = source.replace('<span class="wm">Stonefold</span>', "Stonefold")
    return re.sub(r'<span class="part-(?:budget|calendar|reminders|notes)">([^<]*)</span>', r"\1", source)


def _words(text):
    return re.sub(r"\s+", " ", text).strip()


def guide_index_text(site):
    page = _Topics()
    page.feed(_plain((site / "guide" / "index.html").read_text(encoding="utf-8")))
    entries = [{"p": f"/guide/#{x['id']}", "t": _words(x["t"]), "g": x["g"], "x": _words(" ".join(x["x"]))} for x in page.topics]
    return "window.STONEFOLD_GUIDE=" + json.dumps(entries, ensure_ascii=False, separators=(",", ":")) + ";\n"


def check_search_index(site, file):
    if not (site / "guide" / "index.html").is_file():
        return ["there is no guide to index"]
    if file.read_text(encoding="utf-8") != guide_index_text(site):
        return ["it is not what the guide's page says: rebuild it"]
    return []


PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
# The picture and its colour tag. Exif, text and dates (eXIf, tEXt, zTXt, iTXt, tIME) can hold the device, the
# software, dates and places, so anything not listed here is refused.
PNG_CHUNKS = {b"IHDR", b"PLTE", b"IDAT", b"IEND", b"sRGB", b"gAMA", b"cHRM", b"tRNS"}


def png_problems(data):
    if data[:8] != PNG_SIGNATURE:
        return ["not a PNG"]
    i = 8
    seen_end = False
    while i + 12 <= len(data):
        length = int.from_bytes(data[i:i + 4], "big")
        kind = data[i + 4:i + 8]
        if kind not in PNG_CHUNKS:
            return [f"it carries a {kind.decode('latin-1')} chunk: strip it with scripts/strip-png.py"]
        i += 12 + length
        if kind == b"IEND":
            seen_end = True
            break
    if not seen_end or i != len(data):
        return ["a damaged PNG, or something after its end"]
    return []


def check_png(file):
    return png_problems(file.read_bytes())


def check_ico(file):
    """An .ico of PNGs: its directory in order, every picture a clean PNG, nothing left over."""
    data = file.read_bytes()
    if data[:4] != b"\x00\x00\x01\x00":
        return ["not an .ico"]
    count = int.from_bytes(data[4:6], "little")
    end = 6 + 16 * count
    for n in range(count):
        entry = data[6 + 16 * n:22 + 16 * n]
        size = int.from_bytes(entry[8:12], "little")
        offset = int.from_bytes(entry[12:16], "little")
        if offset != end or offset + size > len(data):
            return ["a damaged .ico"]
        problems = png_problems(data[offset:offset + size])
        if problems:
            return problems
        end = offset + size
    if end != len(data):
        return ["something after the pictures in the .ico"]
    return []


def check_svg(file):
    if file.name == BADGE_FILE:
        whole = hashlib.sha256(file.read_bytes()).hexdigest() == BADGE_SHA256
        return [] if whole else ["Apple's badge isn't the artwork Apple supplied: it may not be changed"]
    return svg_problems(file.read_text(encoding="utf-8"))


def svg_problems(svg):
    problems = []
    if re.search(r"<script|<foreignObject|<image|<use|href=|\son\w+=|<style|<text|font|url\((?!#[a-z]+\))", svg, re.IGNORECASE):
        problems.append("the picture may hold only shapes (no scripts, links, styles, or words set in a font)")
    problems += check_words(re.sub(r"<[^>]+>", " ", svg), a_page=False)
    return problems


def check_font(site, file):
    """The one font: at its own path, a WOFF2, no bigger than a few kilobytes, exactly the pinned bytes."""
    if str(file.relative_to(site)) != FONT_FILE:
        return [f"the only font file is {FONT_FILE}"]
    data = file.read_bytes()
    problems = []
    if data[:4] != b"wOF2":
        problems.append("not a WOFF2")
    if len(data) > 30000:
        problems.append("a font this big is not the heading font")
    if hashlib.sha256(data).hexdigest() != FONT_SHA256:
        problems.append("it changed. Look at it, and if it is right, put its new SHA-256 in scripts/check.py")
    return problems


def check_jpg(site, file):
    """A picture of the app: under /pictures/, and carrying nothing but the picture and its colour profile.
    Exif and XMP (APP1) can hold the device, the software, dates and places; comments can hold anything."""
    if not ("/" + str(file.relative_to(site))).startswith(SCREENSHOTS):
        return [f"a .jpg is published only under {SCREENSHOTS}"]
    data = file.read_bytes()
    if data[:2] != b"\xff\xd8":
        return ["not a JPEG"]
    i = 2
    while i + 4 <= len(data):
        if data[i] != 0xFF:
            return ["a damaged JPEG"]
        marker = data[i + 1]
        if marker == 0xDA:
            return []
        if marker in (0xE1, 0xFE):
            return ["it carries Exif, XMP or a comment: strip it before publishing"]
        i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    return ["a damaged JPEG"]


# Home's own lines, from its title to its canonical link, and what stands in their place on the page in docs/p3rk5/.
OWN_LINES = re.compile(r'<title>.*?<link rel="canonical"[^>]*>', re.S)
COPY_LINES = """<title>Stonefold</title>
  <meta name="robots" content="noindex">
  <noscript><meta http-equiv="refresh" content="0; url=/"></noscript>"""
EARLY_TAG = '<script src="/p3rk5/early.js"></script>'
# Where a link on Home may lead outside this site: p3rk5.com and its places. (The other is Home's own address in full.)
HOME_LINKS = re.compile(r"https://p3rk5\.com(?:/#[a-z]+)?|https://stonefoldapp\.com/#stonefold")


def check_home(site, file):
    """Home: the pinned page in docs/p3rk5/, word for word, with its own first lines and the script that keeps the look."""
    raw, problems = file.read_text(encoding="utf-8"), []
    own = OWN_LINES.search(raw)
    if not own:
        return ["it has no title, or no canonical link after it"]
    made = ((site / COPY / "index.html").read_text(encoding="utf-8").replace(COPY_LINES, own.group(0))
            .replace(EARLY_TAG, f'{EARLY_TAG}\n  <script src="{LOOK_JS}"></script>'))
    if raw != made:
        problems.append("it is not p3rk5.com's page as docs/p3rk5/ has it: change that page in its own repo and write it here again (python3 check.py --write-copy there)")
    # Its own lines say what the page is, to a search engine and in a link preview, and do nothing else.
    head = Page()
    head.feed("<head>" + own.group(0))
    problems += head.problems
    if set(re.findall(r"<(\w+)", own.group(0))) - {"title", "meta", "link"} or len(re.findall("<link", own.group(0))) != 1:
        problems.append("its own lines hold a title, meta lines and the canonical link, and nothing else")
    if not head.title.strip() or not head.description:
        problems.append("no <title>, or no description")
    if head.canonical != ADDRESS + "/" or f'property="og:url" content="{ADDRESS}/"' not in own.group(0):
        problems.append(f"its canonical link and its og:url are {ADDRESS}/")
    if head.refresh is not None or "robots" in own.group(0):
        problems.append("search may list Home, and it sends nobody elsewhere")
    # Home opens as p3rk5.com does, with its first lines and the list on show (the owner, 2026-12-27: "They need to look
    # the same"). Of the places Stonefold comes first, whole, and its headline is the page's one h1.
    section = re.search(r'<div id="shelf">\s*<section class="entry place wide" id="stonefold" data-place>(.*?)</section>', raw, re.S)
    if not section or '<div id="intro">' not in raw:
        return problems + ["p3rk5.com's first lines aren't on show, or Stonefold isn't the first place after them"]
    if len(re.findall(r"<h1\b", raw)) != 1 or "<h1>" not in section.group(1):
        problems.append("the one <h1> is Stonefold's headline")
    problems += [f"Stonefold's section has no link to {path}" for path in ("/guide/", "/privacy/", "/support/") if f'href="{path}"' not in section.group(1)]
    # Apple's badge in the store link, and the line crediting Apple, once each, in that section. They alone may say
    # "App Store", so they are taken out before the words and the links are read.
    told = section.group(1)
    for tag, what in ((BADGE_TAG, "Apple's badge in the App Store link (BADGE_TAG)"), (CREDIT, "the line crediting Apple's trademarks (CREDIT)")):
        if told.count(tag) != 1 or raw.count(tag) != 1:
            problems.append(f"Stonefold's section has {what} once, word for word")
        told, raw = told.replace(tag, "", 1), raw.replace(tag, "", 1)
    if BADGE_FILE in raw or STORE_LINK in raw:
        problems.append("the App Store link and Apple's badge stand together, once")
    page = Page()
    page.feed(told)
    content = " ".join(re.findall(r'content="([^"]*)"', own.group(0)))
    words = " ".join([head.title, content, *page.words])
    problems += check_words(words, a_page=False)
    found = re.search(NO_COMPANY_NAME, words)
    if found:
        problems.append(f"says {found.group(0)!r}: the site names no company (decision 73)")
    ids = ids_of(site, "/")
    for href in re.findall(r'<a\b[^>]*?\shref="([^"]*)"', raw):
        if href.startswith("#"):
            good = href[1:] in ids
        elif href.startswith("/") and not href.startswith("//"):
            good = resolves(site, href)
        else:
            good = HOME_LINKS.fullmatch(href)
        if not good:
            problems.append(f"{href}: the link goes nowhere, or not to a page Home may lead to")
    return problems


def check_copy(site, pins=None):
    """p3rk5.com's page and its files, as made for this site: whole, unchanged, and as private as every other page."""
    folder, pins, problems = site / COPY, pins or COPY_SHA256, []
    names = sorted(p.name for p in folder.iterdir() if p.name != ".DS_Store")
    if names != sorted(pins):
        return [f"it holds {', '.join(names)}; it should hold {', '.join(sorted(pins))}"]
    text = {name: (folder / name).read_text(encoding="utf-8") for name in names}
    for name in names:
        if hashlib.sha256(text[name].encode("utf-8")).hexdigest() != pins[name]:
            problems.append(f"{name} changed. It is made from p3rk5.com's page (python3 check.py --write-copy there): read it, and if it is right, put its new SHA-256 in scripts/check.py")
    page = text["index.html"]
    if re.findall(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', page) != [CSP]:
        problems.append("the content-security rule is missing or changed")
    for line, why in [
        ('<html lang="en" data-guest>', "the mark its scripts go by on this site is missing"),
        ('<meta name="referrer" content="no-referrer">', "<meta name=referrer content=no-referrer> is missing"),
        ('<meta name="robots" content="noindex">', "it must stay out of search"),
        ('<noscript><meta http-equiv="refresh" content="0; url=/"></noscript>', "with scripts off it must lead to Home"),
    ]:
        if line not in page:
            problems.append(why)
    for pattern, why in [
        (r"<!--", "an HTML comment (published pages carry none)"),
        (r"<(?:iframe|frame|object|embed|video|audio|base|style)\b", "nothing is embedded, and no styles are written in"),
        (r"\s(?:style|on\w+|action|poster|ping)=", "no inline styles, no event handlers, and nothing is posted"),
        (r"github\.com/\w", "Otto's links lead back to p3rk5.com: this site doesn't name the owner"),
    ]:
        if re.search(pattern, page):
            problems.append(why)
    loads = re.findall(r'<(?:script|img)\b[^>]*?\ssrc="([^"]*)"', page) + re.findall(r'<link\b[^>]*?\shref="([^"]*)"', page)
    loads += [part.split()[0] for found in re.findall(r'\ssrcset="([^"]*)"', page) for part in found.split(",")]
    problems += [f"{file}: not a file of this site" for file in loads if not file.startswith("/") or file.startswith("//") or not resolves(site, file)]
    if re.findall(r"url\(([^)]*)\)", text["styles.css"]) != ['"/p3rk5/name.svg"'] or "@import" in text["styles.css"]:
        problems.append("its stylesheet loads one thing, name.svg")
    # The drawing uses one of its own shapes twice ("#o"), which draws nothing from anywhere else.
    problems += svg_problems(re.sub(r"<use href='#[a-z]+'", "<g", text["name.svg"]))
    for name in ("script.js", "early.js"):
        for pattern, why in [
            (r"\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|import)\s*\(", "it may not reach the network"),
            (r"\bcookie\s*=|document\.cookie|localStorage|sessionStorage|indexedDB|\bcaches\b", "it may keep nothing"),
            (r"\beval\b|Function\(|innerHTML|outerHTML|insertAdjacentHTML|document\.write", "it may not make code or markup out of words"),
        ]:
            if re.search(pattern, text[name]):
                problems.append(f"{name}: {why}")
    return problems


def check_site(site):
    failures = {}
    if site == SITE and not (site / COPY / "index.html").is_file():
        failures[COPY + "/"] = ["p3rk5.com's page is missing: Home runs its scripts and wears its stylesheet"]
    elif (site / COPY).is_dir():
        problems = check_copy(site)
        if problems:
            failures[COPY + "/"] = problems
    files = sorted(p for p in site.rglob("*") if p.is_file())
    if not any(p.suffix == ".html" for p in files):
        failures[str(site)] = ["no pages found"]
    for file in files:
        name = str(file.relative_to(site))
        if name.startswith(COPY + "/"):
            continue        # check_copy has read it
        if file.name in ALLOWED_NAMES:
            problems = []
        elif file.suffix not in ALLOWED_FILES:
            problems = ["this kind of file is not published"]
        elif file.suffix == ".html":
            # Home is p3rk5.com's page. (The self-test's small site has no such page, and its index.html is a plain one.)
            problems = check_home(site, file) if name == "index.html" and (site / COPY).is_dir() else check_page(site, file)
        elif file.suffix == ".css":
            problems = check_css(file)
        elif file.suffix == ".svg":
            problems = check_svg(file)
        elif file.suffix == ".js":
            problems = check_js(site, file)
        elif file.suffix == ".jpg":
            problems = check_jpg(site, file)
        elif file.suffix == ".png":
            problems = check_png(file)
        elif file.suffix == ".ico":
            problems = check_ico(file)
        elif file.suffix == ".woff2":
            problems = check_font(site, file)
        elif file.suffix == ".xml":
            problems = check_sitemap(site, file)
        else:
            problems = []
        if problems:
            failures[name] = problems
    return failures


GOOD_PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<meta name="referrer" content="no-referrer">
<title>T</title><meta name="description" content="D">
<link rel="canonical" href="https://stonefoldapp.com/"><link rel="stylesheet" href="/styles.css"><script src="/theme.js"></script><script src="/backdrop.js"></script>{head}</head>
<body><header><nav><a href="/">Home</a></nav><button type="button" id="theme-toggle" aria-label="Switch theme" hidden></button></header>
<main><h1>One</h1>{body}</main><footer>© 2026 p3rk5</footer></body></html>
"""

SEARCH_TAGS = '<script src="/guide/search-index.js"></script><script src="/guide/search.js"></script>'
# A guide page for the self-test: the same page, with the guide's tree and article, and its search after the content.
GUIDE_PAGE = (GOOD_PAGE.replace("<main><h1>One</h1>{body}</main>", "<main>{body}</main>").replace("</body>", "{scripts}</body>")
              .replace('<link rel="canonical" href="https://stonefoldapp.com/">', "{canon}"))
# The theme key as GOOD_PAGE writes it: a page that only sends a reader on is made without it.
KEY_TAG = '<button type="button" id="theme-toggle" aria-label="Switch theme" hidden></button>'
GUIDE_HOME = ('<div class="wrap guide"><nav class="tree tree-d" aria-label="Guide"><a href="/guide/#a-b">B</a></nav>'
              '<article class="article"><div class="gsearch" id="guide-search" hidden></div><h1>Guide</h1>'
              '<h2 class="sec" id="a">A</h2>'
              '<section class="topic" id="a-b"><h3>B</h3><p>Some words here.</p></section></article></div>')
GUIDE_STUB = '<h1>B</h1><p>This page moved. It is now <a href="/guide/#a-b">A: B</a>.</p>'
STUB_HEAD = '<meta http-equiv="refresh" content="0; url=/guide/#a-b">'
GUIDE_CANON = '<link rel="canonical" href="https://stonefoldapp.com/guide/">'

BAD = [
    ("a script", "body", "<script>1</script>"),
    ("a second copy of the switch's script", "body", '<script src="/theme.js"></script>'),
    ("the switch's script, deferred to another file", "head", '<script src="/theme.js" integrity="x"></script>'),
    ("another button", "body", '<button type="button">Buy</button>'),
    ("the old picker's button for a theme", "body", '<button type="button" data-look="frost"></button>'),
    ("a second theme key", "body", '<button type="button" id="theme-toggle" aria-label="Switch theme" hidden></button>'),
    ("a script from elsewhere", "head", '<script src="https://example.com/a.js"></script>'),
    ("an event handler", "body", '<p onclick="x()">hi</p>'),
    ("an inline style", "body", '<p style="color:red">hi</p>'),
    ("a picture from elsewhere", "body", '<img src="https://example.com/p.gif" alt="" width="1" height="1">'),
    ("a picture that isn't there", "body", '<img src="/nope.svg" alt="" width="1" height="1">'),
    ("a picture with no alt", "body", '<img src="/mark.svg" width="1" height="1">'),
    ("a picture list", "body", '<img src="/mark.svg" srcset="/mark.svg 1x, https://example.com/p.gif 2x" alt="" width="1" height="1">'),
    ("a source from elsewhere", "body", '<picture><source srcset="https://example.com/p.svg" media="(min-width: 1px)"></picture>'),
    ("a web font", "head", '<link rel="stylesheet" href="https://fonts.example.com/f.css">'),
    ("a preconnect", "head", '<link rel="preconnect" href="/x">'),
    ("a manifest", "head", '<link rel="manifest" href="/mark.svg">'),
    ("an icon from elsewhere", "head", '<link rel="apple-touch-icon" href="https://example.com/i.png">'),
    ("an icon that isn't there", "head", '<link rel="apple-touch-icon" href="/nope.png">'),
    ("a form", "body", "<form></form>"),
    ("an iframe", "body", "<iframe></iframe>"),
    ("a refresh", "head", '<meta http-equiv="refresh" content="0;url=https://example.com">'),
    ("a dead link", "body", '<a href="/nowhere/">x</a>'),
    ("an unlisted outside link", "body", '<a href="https://example.com/">x</a>'),
    ("another address", "body", '<a href="mailto:someone@example.com">x</a>'),
    ("a skipped heading", "body", "<h3>x</h3>"),
    ("a second h1", "body", "<h1>x</h1>"),
    ("a comment", "body", "<!-- note -->"),
    ("never leaves", "body", "<p>Your data never leaves your device.</p>"),
    ("military-grade", "body", "<p>Military-grade encryption.</p>"),
    ("the label", "body", "<p>Data Not Collected.</p>"),
    ("download", "body", "<p>Download it today.</p>"),
    ("the store", "body", "<p>Soon on the App Store.</p>"),
    ("a price", "body", "<p>$9.99 once.</p>"),
    ("a price that only starts like the owner's", "body", "<p>$29.995 once.</p>"),
    ("the owner's price in euros", "body", "<p>€29.99 once.</p>"),
    ("the old price", "body", "<p>$24.99 once.</p>"),
    ("a working title", "body", "<p>Teasel Notes</p>"),
    ("recovery", "body", "<p>We can recover your passphrase.</p>"),
    ("recovering, beside the sheet", "body", "<p>Print the recovery sheet. We can do the recovery for you.</p>"),
    ("only you", "body", "<p>Only you can open it.</p>"),
    ("hardware", "body", "<p>The Secure Enclave guards the key.</p>"),
    ("sharing", "body", "<p>Sharing is by invitation.</p>"),
    ("sharing, beside Apple's name", "body", "<p>Family Sharing is Apple's. Sharing is ours.</p>"),
    ("a family sharing of our own", "body", "<p>Our family sharing is easy.</p>"),
    ("a model", "body", "<p>It runs on iPhone 11 and later.</p>"),
    ("a retired name", "body", "<p>Bellwether Budget</p>"),
    ("the game by name", "body", "<p>Small Flock is a herding game.</p>"),
    ("the game's line, reworded", "body", "<p>There is a small flock of sheep in here.</p>"),
]


def self_test():
    missed = []
    with tempfile.TemporaryDirectory() as folder:
        site = Path(folder)
        (site / "styles.css").write_text("body { margin: 0 }\n")
        (site / "mark.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>\n')
        theme = (SITE / "theme.js").read_bytes()
        (site / "theme.js").write_bytes(theme)
        backdrop = (SITE / "backdrop.js").read_bytes()
        (site / "backdrop.js").write_bytes(backdrop)
        look = (SITE / "look.js").read_bytes()
        (site / "look.js").write_bytes(look)
        page = site / "index.html"

        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body='<img src="/mark.svg" alt="" width="1" height="1">'))
        if check_site(site):
            print("self-test: a page with the mark was refused:", check_site(site))
            return 1

        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=""))
        if check_site(site):
            print("self-test: the good page was refused:", check_site(site))
            return 1

        allowed = f"<p>The recovery sheet is a page you print. It costs $29.99, paid once.</p><p>Sync is end-to-end encrypted, through your own iCloud.</p><p>Apple's Family Sharing, with Purchase Sharing on.</p><p>{FLOCK_LINE}</p>"
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=allowed))
        if check_site(site):
            print("self-test: the recovery sheet, the owner's price or the game's line was refused:", check_site(site))
            return 1

        for name, where, snippet in BAD:
            parts = {"head": "", "body": ""}
            parts[where] = snippet
            page.write_text(GOOD_PAGE.format(csp=CSP, **parts))
            if not check_site(site):
                missed.append(name)

        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body="").replace("© 2026 p3rk5", "© 2026 p3rk5 Stonefold Labs LLC"))
        if not check_site(site):
            missed.append("a page that names the company")
        page.write_text(GOOD_PAGE.format(csp="default-src *", head="", body=""))
        if not check_site(site):
            missed.append("a loosened content-security rule")
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body="").replace(KEY_TAG, ""))
        if not check_site(site):
            missed.append("a page without the theme key")
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body="").replace(KEY_TAG, KEY_TAG.replace(" hidden", "")))
        if not check_site(site):
            missed.append("a theme key that shows before its script runs")
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=""))

        for name, css in [("a css import", '@import "x.css";'), ("a css font", "@font-face { }"),
                          ("a css url", "body { background: url(https://example.com/x.png) }"),
                          ("another animation beside the blink", BLINK + "\n.dot { animation: blink 1s infinite }"),
                          ("a faster blink", BLINK.replace("1.1s", "0.2s")),
                          ("a faster pulse", PULSE.replace("2.4s", "0.2s")),
                          ("a pulse that ignores less motion", PULSE.split("\n\n@media")[0]),
                          ("another animation beside the pulse", PULSE + "\n.mark { animation: pulse 1s infinite }"),
                          ("a transition", "a { transition: color 1s }")]:
            (site / "styles.css").write_text(css)
            if not check_site(site):
                missed.append(name)
        (site / "styles.css").write_text("body { margin: 0 }\n")

        # Apple's badge: its exact bytes pass, changed ones don't, and no page but the real Home may show it.
        badge = (SITE / BADGE_FILE).read_bytes()
        (site / BADGE_FILE).write_bytes(badge)
        if check_site(site):
            missed.append("Apple's own badge should be clean")
        (site / BADGE_FILE).write_bytes(badge.replace(b"<g>", b"<g >", 1))
        if not check_site(site):
            missed.append("a changed badge")
        (site / BADGE_FILE).write_bytes(badge)
        plain = page.read_text(encoding="utf-8")
        for name, tag in [("the badge on a page other than Home", BADGE_TAG.replace(STORE_LINK, "/")),
                          ("the store link on a page other than Home", f'<a href="{STORE_LINK}" rel="noreferrer">Here</a>')]:
            page.write_text(plain.replace("</h1>", "</h1>" + tag), encoding="utf-8")
            if not check_site(site):
                missed.append(name)
        page.write_text(plain, encoding="utf-8")
        (site / BADGE_FILE).unlink()

        for name, svg in [("words in a picture", '<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Avenir Next">HI</text></svg>'),
                          ("a script in a picture", '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'),
                          ("a picture that reaches out for its colour", '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="url(https://example.com/a.svg#b)"/></svg>'),
                          ("a picture that takes its colour from another file", '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="url(/mark.svg#b)"/></svg>')]:
            (site / "mark.svg").write_text(svg)
            if not check_site(site):
                missed.append(name)
        (site / "mark.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>\n')

        (site / "theme.js").write_bytes(theme + b'\nfetch("/log");\n')
        if not check_site(site):
            missed.append("a changed theme.js")
        (site / "theme.js").write_bytes(theme)

        (site / "styles.css").write_text(BLINK + "\n" + PULSE + "\nbody { margin: 0 }\n")
        if check_site(site):
            print("self-test: the cursor's blink or the dot's pulse was refused:", check_site(site))
            return 1
        (site / "styles.css").write_text("body { margin: 0 }\n")

        # Home's look: pinned, on Home and only there, and it may not reach out or keep anything but the one word.
        for name, more in [("a changed look.js", b"\n"), ("a look that reaches the network", b'\nfetch("/log");\n'),
                           ("a look that asks the browser more", b"\nwindow.navigator.sendBeacon;\n"),
                           ("a look that keeps another word", b'\nlocalStorage.setItem("seen", "1");\n'),
                           ("a look that makes something", b'\ndocument.createElement("img");\n')]:
            (site / "look.js").write_bytes(look + more)
            if len(check_look_js(site / "look.js")) < (1 if name.startswith("a changed") else 2) or not check_site(site):
                missed.append(name)
        (site / "look.js").write_bytes(look)
        # A clean picture under /pictures/ passes; with Exif, or anywhere else, it doesn't.
        clean_jpg = b"\xff\xd8\xff\xe0\x00\x04JF\xff\xda\x00\x02\xff\xd9"
        exif_jpg = b"\xff\xd8\xff\xe1\x00\x08Exif\x00\x00\xff\xda\x00\x02\xff\xd9"
        (site / "pictures").mkdir()
        (site / "pictures" / "1.jpg").write_bytes(clean_jpg)
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body='<img src="/pictures/1.jpg" alt="" width="1" height="1">'))
        if check_site(site):
            print("self-test: a clean screenshot was refused:", check_site(site))
            return 1
        for name, where, data, body in [
            ("a picture with Exif", "pictures/1.jpg", exif_jpg, '<img src="/pictures/1.jpg" alt="" width="1" height="1">'),
            ("a .jpg outside /pictures/", "1.jpg", clean_jpg, '<img src="/1.jpg" alt="" width="1" height="1">'),
        ]:
            (site / where).write_bytes(data)
            page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=body))
            if not check_site(site):
                missed.append(name)
            (site / where).unlink()
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=""))

        # A clean PNG and .ico pass; a PNG with Exif or text, or an .ico holding one, does not.
        def chunk(kind, body=b""):
            return len(body).to_bytes(4, "big") + kind + body + b"\x00\x00\x00\x00"
        clean_png = PNG_SIGNATURE + chunk(b"IHDR", b"\x00" * 13) + chunk(b"sRGB", b"\x00") + chunk(b"IDAT", b"x") + chunk(b"IEND")
        exif_png = PNG_SIGNATURE + chunk(b"IHDR", b"\x00" * 13) + chunk(b"eXIf", b"MM") + chunk(b"IDAT", b"x") + chunk(b"IEND")
        text_png = PNG_SIGNATURE + chunk(b"IHDR", b"\x00" * 13) + chunk(b"tEXt", b"a\x00b") + chunk(b"IDAT", b"x") + chunk(b"IEND")

        def ico_of(png):
            return b"\x00\x00\x01\x00\x01\x00" + b"\x10\x10\x00\x00\x01\x00\x20\x00" + len(png).to_bytes(4, "little") + (22).to_bytes(4, "little") + png

        for name, where, data in [("a clean PNG", "icon.png", clean_png), ("a clean .ico", "favicon.ico", ico_of(clean_png))]:
            (site / where).write_bytes(data)
            if check_site(site):
                print(f"self-test: {name} was refused:", check_site(site))
                return 1
            (site / where).unlink()
        for name, where, data in [("a PNG with Exif", "icon.png", exif_png), ("a PNG with text", "icon.png", text_png),
                                  ("a PNG with a tail", "icon.png", clean_png + b"x"), ("an .ico holding a PNG with Exif", "favicon.ico", ico_of(exif_png)),
                                  ("an .ico with a tail", "favicon.ico", ico_of(clean_png) + b"x"), ("a fake PNG", "icon.png", b"not a picture")]:
            (site / where).write_bytes(data)
            if not check_site(site):
                missed.append(name)
            (site / where).unlink()

        (site / "tracker.js").write_text("1")
        if not check_site(site):
            missed.append("a .js file")
        (site / "tracker.js").unlink()

        # The backdrop: pinned, on every page, and it may not reach out, keep a word or make anything but a canvas.
        for name, more in [("a changed backdrop.js", b"\n"), ("a backdrop that reaches the network", b'\nfetch("/log");\n'),
                           ("a backdrop that keeps a word", b'\nlocalStorage.setItem("seen", "1");\n'),
                           ("a backdrop that makes a picture", b'\ndocument.createElement("img");\n')]:
            (site / "backdrop.js").write_bytes(backdrop + more)
            if not check_site(site):
                missed.append(name)
        (site / "backdrop.js").write_bytes(backdrop)
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body="").replace('<script src="/backdrop.js"></script>', ""))
        if not check_site(site):
            missed.append("a page without the backdrop")
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=""))

        font = (SITE / FONT_FILE).read_bytes()
        (site / "fonts").mkdir()
        (site / "fonts" / "stonefold-display.woff2").write_bytes(font)
        (site / "styles.css").write_text(FONT_FACE + "\nbody { margin: 0 }\n")
        if check_site(site):
            print("self-test: the heading font and its one @font-face were refused:", check_site(site))
            return 1
        for name, where, data in [("a changed font file", "fonts/stonefold-display.woff2", font + b"x"),
                                  ("a font file in another place", "fonts/other.woff2", font),
                                  ("a font that is not a WOFF2", "fonts/stonefold-display.woff2", b"not a font")]:
            (site / where).write_bytes(data)
            if not check_site(site):
                missed.append(name)
            (site / where).unlink() if where != "fonts/stonefold-display.woff2" else (site / where).write_bytes(font)
        (site / "styles.css").write_text(FONT_FACE + "\n@font-face { font-family: x; src: url(\"/fonts/other.woff2\") }\n")
        if not check_site(site):
            missed.append("a second @font-face")
        (site / "styles.css").write_text("body { margin: 0 }\n")

        # The guide's search: its script, its index and its two tags pass on the guide's pages, and fail changed or anywhere else.
        search = (SITE / "guide" / "search.js").read_bytes()
        (site / "guide" / "a" / "b").mkdir(parents=True)

        def guide(scripts=SEARCH_TAGS, home=GUIDE_HOME, stub=GUIDE_STUB, stub_head=STUB_HEAD, home_head="", stub_canon=GUIDE_CANON):
            for where, body, head, tags, canon in (("guide/index.html", home, home_head, scripts, GUIDE_CANON),
                                                   ("guide/a/b/index.html", stub, stub_head, "", stub_canon)):
                text = GUIDE_PAGE.format(csp=CSP, head=head, body=body, scripts=tags, canon=canon)
                (site / where).write_text(text if where == "guide/index.html" else text.replace(KEY_TAG, "", 1))
            (site / "guide" / "search.js").write_bytes(search)
            (site / "guide" / "search-index.js").write_text(guide_index_text(site), encoding="utf-8")

        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=""))
        guide()
        if check_site(site):
            print("self-test: a guide with its search and an old address was refused:", check_site(site))
            return 1
        guide(scripts="")
        if not check_site(site):
            missed.append("the guide without its search")
        guide(scripts='<script src="/look.js"></script>' + SEARCH_TAGS)
        if not check_site(site):
            missed.append("Home's look script on a page other than Home")
        guide()
        page.write_text(GOOD_PAGE.format(csp=CSP, head=SEARCH_TAGS, body=""))
        if not check_site(site):
            missed.append("the search on a page outside the guide")
        page.write_text(GOOD_PAGE.format(csp=CSP, head="", body=""))
        (site / "guide" / "search.js").write_bytes(search + b'\nfetch("/log");\n')
        if not check_site(site):
            missed.append("a changed search.js")
        (site / "guide" / "search.js").write_bytes(search)
        (site / "guide" / "search-index.js").write_text(guide_index_text(site).replace("Some words here.", "Some other words."), encoding="utf-8")
        if not check_site(site):
            missed.append("a search index that says what the page doesn't")
        guide(home=GUIDE_HOME.replace('id="guide-search" ', ""))
        if not check_site(site):
            missed.append("the guide without the search box's place")
        guide(stub_head=STUB_HEAD.replace("#a-b", "#a-c"))
        if not check_site(site):
            missed.append("an old guide address that sends to the wrong place")
        guide(stub_canon="")
        if not check_site(site):
            missed.append("an old guide address without its canonical link")
        guide(stub=GUIDE_STUB + KEY_TAG)
        if not check_site(site):
            missed.append("an old guide address with a theme key")
        guide()
        no_canon = GOOD_PAGE.format(csp=CSP, head="", body="")
        for name, html in [("a page without its canonical link", no_canon.replace('<link rel="canonical" href="https://stonefoldapp.com/">', "")),
                           ("a canonical link to another site", no_canon.replace("https://stonefoldapp.com/", "https://example.com/")),
                           ("a canonical link to another page", no_canon.replace('href="https://stonefoldapp.com/"', 'href="https://stonefoldapp.com/guide/"')),
                           ("two canonical links", no_canon.replace("</head>", '<link rel="canonical" href="https://stonefoldapp.com/"></head>'))]:
            page.write_text(html)
            if not check_site(site):
                missed.append(name)
        page.write_text(no_canon)
        (site / "sitemap.xml").write_text(sitemap_text(site), encoding="utf-8")
        if check_site(site):
            print("self-test: the sitemap was refused:", check_site(site))
            return 1
        (site / "sitemap.xml").write_text(sitemap_text(site).replace("/guide/", "/nowhere/"), encoding="utf-8")
        if not check_site(site):
            missed.append("a sitemap that is not the site's pages")
        (site / "sitemap.xml").unlink()
        (site / "feed.xml").write_text("<rss/>")
        if not check_site(site):
            missed.append("an .xml file other than the sitemap")
        (site / "feed.xml").unlink()
        guide(home_head=STUB_HEAD)
        if not check_site(site):
            missed.append("a meta refresh on the guide's own page")
        guide(home=GUIDE_HOME.replace("Some words here.", 'Some words <a href="/guide/#nope">here</a>.'))
        if not check_site(site):
            missed.append("a link to a place that is not on the page")

    # Home, and p3rk5.com's page behind it: the real ones pass, and each of these changes to them is caught.
    planted = 0
    with tempfile.TemporaryDirectory() as folder:
        site = Path(folder) / "docs"
        shutil.copytree(SITE, site)
        home = site / "index.html"

        def pinned():
            return {n: hashlib.sha256((site / COPY / n).read_bytes()).hexdigest() for n in COPY_SHA256}

        if check_copy(site) or check_home(site, home):
            print("self-test: Home or p3rk5.com's page was refused:", check_copy(site), check_home(site, home))
            return 1
        for name, where, old, new in [
            ("a changed script in the copy", "p3rk5/script.js", "'use strict';", "'use strict'; "),
            ("a copy whose script reaches the network", "p3rk5/script.js", "'use strict';", "'use strict'; fetch('/log');"),
            ("a copy whose script keeps a word", "p3rk5/early.js", "'use strict';", "'use strict'; localStorage.x = 1;"),
            ("a copy with a looser content rule", "p3rk5/index.html", "img-src 'self'", "img-src 'self' data:"),
            ("a copy that search can list", "p3rk5/index.html", '  <meta name="robots" content="noindex">\n', ""),
            ("a copy without its mark", "p3rk5/index.html", " data-guest", ""),
            ("a copy that names the owner's page", "p3rk5/index.html", 'href="https://p3rk5.com/#otto"', 'href="https://github.com/x/otto"'),
            ("a copy with a picture from elsewhere", "p3rk5/index.html", 'src="/pictures/', 'src="https://example.com/pictures/'),
        ]:
            before = (site / where).read_text(encoding="utf-8")
            after = before.replace(old, new, 1)
            (site / where).write_text(after, encoding="utf-8")
            planted += 1
            # Each is caught by its own rule, not only because the file no longer matches its pin.
            if after == before or not check_copy(site, None if name.startswith("a changed") else pinned()):
                missed.append(name)
            (site / where).write_text(before, encoding="utf-8")
        # Home: a change to it alone is caught by the comparison. The rest are made in both pages at once, so that only
        # the rule in question can catch them.
        copy = site / COPY / "index.html"
        for name, old, new, both in [
            ("Home changed by hand", "with a reminder to pay.</p>", "with a reminder.</p>", False),
            ("Home without the script that keeps the look", f'\n  <script src="{LOOK_JS}"></script>', "", False),
            ("Home with a looser content rule", "img-src 'self'", "img-src 'self' data:", False),
            ("Home kept out of search", '<link rel="canonical"', '<meta name="robots" content="noindex">\n<link rel="canonical"', False),
            ("Home with a script among its own lines", '<link rel="canonical"', '<script src="/theme.js"></script><link rel="canonical"', False),
            ("Home that sends readers elsewhere", '<link rel="canonical"', '<meta http-equiv="refresh" content="0; url=/guide/"><link rel="canonical"', False),
            ("Home with another page's canonical link", f'rel="canonical" href="{ADDRESS}/"', f'rel="canonical" href="{ADDRESS}/guide/"', False),
            ("Home without a description", '<meta name="description"', '<meta name="note"', False),
            ("Home whose description names the company", '<meta name="description" content="', '<meta name="description" content="Stonefold Labs. ', False),
            ("Home that hides p3rk5.com's first lines", '<div id="intro">', '<div id="intro" hidden>', True),
            ("Home with a second h1", '<h2 class="headline"', '<h1 class="headline"', True),
            ("Home whose headline is no h1", "<h1>", "<h2>", True),
            ("Home without its Support key", 'href="/support/"', 'href="/guide/"', True),
            ("Home that promises what the rules forbid", "with a reminder to pay.</p>", "with a reminder to pay. Your data never leaves your device.</p>", True),
            ("Home without Apple's badge", BADGE_TAG, "", True),
            ("Home with two badges", BADGE_TAG, BADGE_TAG * 2, True),
            ("Home's badge leading elsewhere", BADGE_TAG, BADGE_TAG.replace(STORE_LINK, "/guide/"), True),
            ("Home with a second store link", "</h1>", f'</h1><a href="{STORE_LINK}" rel="noopener noreferrer">Here</a>', True),
            ("Home without the line crediting Apple", CREDIT, "", True),
            ("Home that names the store in its own words", "with a reminder to pay.</p>", "with a reminder to pay. On the App Store.</p>", True),
            ("Home with a link that goes nowhere", 'href="/pictures/mac-2-expenses-tide.jpg"', 'href="/pictures/nope.jpg"', True),
            ("Home with a link to an unlisted site", 'href="https://p3rk5.com/#otto"', 'href="https://example.com/"', True),
        ]:
            was = [(p, p.read_text(encoding="utf-8")) for p in (home, copy)[:2 if both else 1]]
            planted += 1
            for p, text in was:
                p.write_text(text.replace(old, new, 1), encoding="utf-8")
            _IDS.clear()
            told = check_home(site, home)
            if any(old not in text for _, text in was) or not told or (both and any("is not p3rk5.com's page" in line for line in told)):
                missed.append(name)
            for p, text in was:
                p.write_text(text, encoding="utf-8")
        _IDS.clear()
        (site / COPY / "more.js").write_text("1")
        planted += 1
        if not check_copy(site):
            missed.append("another file beside the copy")

    if missed:
        print("self-test: these slipped through:", ", ".join(missed))
        return 1
    print(f"self-test: all {len(BAD) + 55 + planted} planted faults were caught")
    return 0


def main():
    if "--self-test" in sys.argv:
        return self_test()
    if "--sitemap" in sys.argv:
        (SITE / "sitemap.xml").write_text(sitemap_text(SITE), encoding="utf-8")
        print("wrote docs/sitemap.xml")
    failures = check_site(SITE)
    if not (SITE / "sitemap.xml").is_file():
        failures["sitemap.xml"] = ["missing: make it with python3 -I scripts/check.py --sitemap"]
    if failures:
        for name, problems in failures.items():
            for problem in problems:
                print(f"{name}: {problem}")
        print(f"\nNot clean: {sum(len(p) for p in failures.values())} problem(s).")
        return 1
    pages = len(list(SITE.rglob("*.html")))
    print(f"clean: {pages} pages checked")
    return 0


if __name__ == "__main__":
    sys.exit(main())
