"""Draws the site's icons and its link picture from the mark and the header's own drawing, in Tide's colours
(2026-12-18 icon of the app, its record 0252). It writes shapes as SVG; a few lines of Swift, run on a Mac, turn them
into PNGs, which then go through strip-png.py. Only needed when the mark, its colours or the link picture change:

    python3 -I scripts/draw-logo-pictures.py <a 1600x1000 picture of the Mac window in Tide, .png or .jpg>
"""
import pathlib
import re
import struct
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
CLEANER = ROOT / "scripts" / "strip-png.py"

# The eight stones, in the mark's own 256 units, as the app's IconArt has them; the middle is (125, 126).
STONES = "".join('<rect x="%d" y="%d" width="%d" height="%d" rx="14"/>' % r for r in [
    (64, 38, 56, 28), (130, 38, 56, 28), (37, 65, 28, 56), (37, 131, 28, 56),
    (185, 65, 28, 56), (185, 131, 28, 56), (64, 186, 45, 28), (141, 186, 45, 28)])
# Tide's icon: the tile top to foot, the stones corner to corner.
TILE, STONE = ("#171C25", "#090B0F"), ("#6D9BFF", "#4EE1C1")
PAGE, TEXT, ACCENT = "#090B0F", "#E9EDF3", "#6D9BFF"


def gradient(name, ends, x1, y1, x2, y2):
    return (f'<linearGradient id="{name}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'
            f'<stop offset="0" stop-color="{ends[0]}"/><stop offset="1" stop-color="{ends[1]}"/></linearGradient>')


def icon(across, corner):
    """The mark on its tile. `across` is the tile's side in the mark's units: 220 for the tab, where the mark must
    read small; 292.57 for a home screen, the app icon's own proportion (176 units are 616 of its 1024)."""
    x, y = 125 - across / 2, 126 - across / 2
    box = " ".join(f"{n:g}" for n in (x, y, across, across))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" fill="none">\n  <defs>'
            + gradient("tile", TILE, 0, f"{y:g}", 0, f"{y + across:g}") + gradient("stones", STONE, 37, 38, 213, 214) + "</defs>\n"
            + f'  <rect x="{x:g}" y="{y:g}" width="{across:g}" height="{across:g}"' + (f' rx="{corner}"' if corner else "") + ' fill="url(#tile)"/>\n'
            + f'  <g fill="url(#stones)">{STONES}</g>\n</svg>\n')


def link_picture():
    """The header's mark and stacked name at the left; the picture of the app is laid over it at the right."""
    page = (DOCS / "index.html").read_text(encoding="utf-8")
    word = re.search(r'<svg class="wordmark stacked"[^>]*>(.*?)</svg></a>', page, re.S).group(1)
    cut = word.index('<g class="sub"')
    word = word[:cut].replace("currentColor", TEXT) + word[cut:].replace("currentColor", ACCENT)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs>{gradient("stones", STONE, 37, 38, 213, 214)}</defs>'
            f'<rect width="1200" height="630" fill="{PAGE}"/>'
            f'<g transform="translate(56 268.5) scale(0.5256) translate(-37 -38)" fill="url(#stones)">{STONES}</g>'
            f'<g transform="translate(186 268.5) scale(0.3745)">{word}</g></svg>')


SWIFT = r"""
import AppKit
// in.svg out.png width height [picture x y w h corner]
let a = CommandLine.arguments
let w = Int(a[3])!, h = Int(a[4])!
let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
c.interpolationQuality = .high
NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
NSImage(contentsOfFile: a[1])!.draw(in: NSRect(x: 0, y: 0, width: w, height: h))
if a.count > 5 {
    let n = a[6...].map { CGFloat(Double($0)!) }
    let box = CGRect(x: n[0], y: CGFloat(h) - n[1] - n[3], width: n[2], height: n[3])
    let picture = NSBitmapImageRep(data: try! Data(contentsOf: URL(fileURLWithPath: a[5])))!.cgImage!
    c.saveGState()
    c.addPath(CGPath(roundedRect: box, cornerWidth: n[4], cornerHeight: n[4], transform: nil)); c.clip()
    c.draw(picture, in: box)
    c.restoreGState()
    c.setStrokeColor(CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 0.17)); c.setLineWidth(1)
    c.addPath(CGPath(roundedRect: box.insetBy(dx: 0.5, dy: 0.5), cornerWidth: n[4], cornerHeight: n[4], transform: nil)); c.strokePath()
}
try! NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2]))
"""


def main():
    with tempfile.TemporaryDirectory() as folder:
        folder = pathlib.Path(folder)
        (folder / "draw.swift").write_text(SWIFT)
        subprocess.run(["swiftc", "-o", folder / "draw", folder / "draw.swift"], check=True)

        def png(svg, width, height, *more):
            (folder / "in.svg").write_text(svg)
            subprocess.run([folder / "draw", folder / "in.svg", folder / "out.png", str(width), str(height), *map(str, more)], check=True)
            subprocess.run([sys.executable, "-I", CLEANER, folder / "out.png", folder / "clean.png"], check=True)
            return (folder / "clean.png").read_bytes()

        tab, home = icon(220, 48), icon(292.57, 0)
        (DOCS / "favicon.svg").write_text(tab)
        small = {side: png(tab, side, side) for side in (16, 32, 48)}
        (DOCS / "favicon-16.png").write_bytes(small[16])
        (DOCS / "favicon-32.png").write_bytes(small[32])
        head, body, at = struct.pack("<HHH", 0, 1, 3), b"", 6 + 16 * 3
        for side, data in small.items():
            head += struct.pack("<BBBBHHII", side, side, 0, 0, 1, 32, len(data), at + len(body))
            body += data
        (DOCS / "favicon.ico").write_bytes(head + body)
        for name, side in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
            (DOCS / name).write_bytes(png(home, side, side))
        (DOCS / "og.png").write_bytes(png(link_picture(), 1200, 630, sys.argv[1], 548, 127.5, 600, 375, 14))


main()
