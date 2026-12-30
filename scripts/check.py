#!/usr/bin/env python3
"""Checks an app's old site, which only leads to that app's place on p3rk5.com now.

    check.py                    look at the files here
    check.py --new <folder>     also look in a copy of p3rk5.com's files for every page and "#" place these lead to
    check.py --targets          also ask p3rk5.com itself for them (run it BEFORE publishing here: nothing may lead to a
                                page that isn't there yet)
    check.py --live             all of --targets, and compare the live site with the files here (run it after publishing)

It changes nothing, and ends with an error if anything is wrong. The same file, letter for letter, is in the
repositories of stonefoldapp.com, thebooksikeep.com and timetosip.com: which of the three it is looking at is in CNAME.
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

NEW = "https://p3rk5.com/"
PLAIN = {"": "", "privacy/": "privacy/", "support/": "support/"}
# For each old site: the app's folder on p3rk5.com, and where in it each old address leads. Every address a site ever
# had stays here for good. The app that is in the App Store opens the first and the privacy page, and its store page
# links to the privacy and support pages.
SITES = {
    "stonefoldapp.com": ("stonefold/", {
        **PLAIN, "guide/": "guide/", "about/": "", "why/": "", "p3rk5/": "", "price/": "#price",
        "how-it-works/": "guide/#how-it-works", "questions/": "guide/#questions"}),
    "thebooksikeep.com": ("thebooksikeep/", PLAIN),
    "timetosip.com": ("timetosip/", PLAIN),
}
POLICY = "default-src 'none'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'"
NOT_SERVED = {"CNAME", ".nojekyll", ".gitignore"}
LOST = "404.html"

HERE = Path(__file__).resolve().parent
ROOT = HERE if (HERE / "CNAME").is_file() else HERE.parent / "docs"
SITE = (ROOT / "CNAME").read_text(encoding="utf-8").strip()
FOLDER, LEADS = SITES[SITE]
wrong = []


def check(what, problems):
    problems = [p for p in problems if p]
    print(f"{'WRONG' if problems else 'ok':5} {what}" + "".join(f"\n        {p}" for p in problems))
    wrong.extend(problems)


def ask(address, *more):
    """What an address answers with: its number, where it ended, its headers and its body."""
    with tempfile.TemporaryDirectory() as folder:
        body, heads = Path(folder, "body"), Path(folder, "heads")
        done = subprocess.run(["curl", "-sS", "--max-time", "20", "-D", heads, "-o", body, "-w", "%{http_code} %{url_effective}",
                               *more, address], capture_output=True, text=True)
        code, _, end = done.stdout.partition(" ")
        return code, end, heads.read_text(errors="replace") if heads.exists() else "", body.read_bytes() if body.exists() else b""


def ours():
    """The files that belong to the site: what git has or would add."""
    listed = subprocess.run(["git", "-C", ROOT, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "."],
                            capture_output=True, text=True, check=True).stdout
    return sorted(name for name in set(listed.split("\0")) if name and (ROOT / name).is_file())


def one(pattern, text):
    found = re.findall(pattern, text, re.S)
    return found[0] if len(found) == 1 else None


def leads_to(name, to, own):
    """What is wrong with one page: every way it can lead on has to agree, with scripts and without."""
    if not (ROOT / name).is_file():
        return [f"{name}: missing"]
    text = (ROOT / name).read_text(encoding="utf-8")
    head = text.partition("</head>")[0]
    canonical = one(r'<link rel="canonical" href="([^"]*)">', head)
    return [f"{name}: {said}" for said, right in (
        (f"data-to is not {to}", one(r'<html lang="en" data-to="([^"]*)">', text) == to),
        (f"the line for scripts off does not lead to {to}",
         one(r'<noscript><meta http-equiv="refresh" content="0; url=([^"]*)"></noscript>', head) == to),
        (f"its link does not lead to {to}", re.findall(r'<a href="([^"]*)">([^<]*)</a>', text) == [(to, to.removeprefix("https://"))]),
        ("its canonical link is not the new page", canonical == (to.partition("#")[0] if own else None)),
        ("a search engine should be told to leave it out", own or '<meta name="robots" content="noindex">' in head),
        ("a search engine is told to leave it out", not own or "noindex" not in head),
        ("not the policy that lets it load its own files only", one(r'http-equiv="Content-Security-Policy" content="([^"]*)"', head) == POLICY),
        ("forward.js is not its only script", re.findall(r"<script[^>]*>[^<]*", text) == ['<script src="/forward.js">']),
        ("an address of the old site is left in it", f"//{SITE}" not in text),      # its mail address may be
    ) if not right]


files = ours()
pages = {f"{old}index.html": NEW + FOLDER + new for old, new in LEADS.items()}
check(f"every old address of {SITE} leads to its new one, with scripts on or off",
      [p for name, to in pages.items() for p in leads_to(name, to, True)])
check("a page that never was leads to the app's first page", leads_to(LOST, NEW + FOLDER, False))
check("no other page is left here", [f"{n}: not in the table in check.py" for n in files if n.endswith(".html") and n not in pages and n != LOST])

forward = (ROOT / "forward.js").read_text(encoding="utf-8")
check("forward.js adds the \"#\" part and leads on, and keeps and asks for nothing", [
    *(f"no {part}" for part in ("root.dataset.to", "window.location.hash", "window.location.search", "window.location.replace(to.href)") if part not in forward),
    *(f"it has {part}" for part in ("Storage", "cookie", "fetch(", "XMLHttp", "sendBeacon", "import") if part in forward)])

used = {name.lstrip("/") for n in (*pages, LOST) if (ROOT / n).is_file()
        for name in re.findall(r'(?:src|href)="(/[^"]*)"', (ROOT / n).read_text(encoding="utf-8"))}
check("every file a page uses is here", [f"/{n}: missing" for n in sorted(used - set(files))])

if "--new" in sys.argv:
    new = Path(sys.argv[sys.argv.index("--new") + 1])
    problems = []
    for to in sorted({*pages.values(), NEW + FOLDER}):
        path, _, place = to.removeprefix(NEW).partition("#")
        page = new / path / "index.html"
        if not page.is_file():
            problems.append(f"{to}: no such page")
        elif place and f'id="{place}"' not in page.read_text(encoding="utf-8"):
            problems.append(f"{to}: no such place on the page")
    check(f"every page these lead to is in {new}", problems)

if "--targets" in sys.argv or "--live" in sys.argv:
    problems = []
    for to in sorted({*pages.values(), NEW + FOLDER}):
        address, _, place = to.partition("#")
        code, _, _, body = ask(address)
        problems.append(code != "200" and f"{address}: {code or 'no answer'}")
        problems.append(place and f'id="{place}"'.encode() not in body and f"{to}: no such place on the page")
    check("every page these lead to answers on p3rk5.com", problems)

if "--live" in sys.argv:
    problems = []
    for name in (n for n in files if n not in NOT_SERVED):
        code, _, heads, body = ask(f"https://{SITE}/{name.removesuffix('index.html')}")
        problems.append(code != "200" and f"{name}: {code or 'no answer'}")
        problems.append(body != (ROOT / name).read_bytes() and f"{name}: not the file here (the change may not have landed yet)")
        problems.append(re.search(r"^set-cookie:", heads, re.I | re.M) and f"{name}: sets a cookie")
    code, _, _, body = ask(f"https://{SITE}/no-such-page")
    problems.append((code != "404" or body != (ROOT / LOST).read_bytes()) and f"a page that never was: {code}, or not {LOST}")
    check(f"{SITE} serves the files here, and sets no cookie", problems)

    starts = [f"http://{SITE}", f"http://www.{SITE}", f"https://www.{SITE}"]
    if SITE == "stonefoldapp.com":      # the address before this one still leads here, page by page
        starts += [f"{way}{www}stonefoldlabs.com" for way in ("http://", "https://") for www in ("", "www.")]
    check(f"the other ways to write the address end at https://{SITE}", [
        ask(f"{start}/privacy/?a=1", "-L")[1] != f"https://{SITE}/privacy/?a=1" and f"{start}/privacy/?a=1 ends elsewhere" for start in starts])

print()
sys.exit(f"{len(wrong)} thing{'' if len(wrong) == 1 else 's'} to put right." if wrong else print("Nothing wrong."))
