"""Rebuild assets/fonts/jetbrains-mono-2.304.woff2 from the official release.

The npm subsets leave out box drawing and block elements, which the ASCII
art needs, so the site ships its own subset of the full variable font.

    pip install fonttools brotli
    # download JetBrainsMono-2.304.zip from github.com/JetBrains/JetBrainsMono/releases
    python scripts/build-font.py path/to/JetBrainsMono[wght].ttf
"""

import sys
from pathlib import Path

from fontTools import subset

OUT = Path(__file__).resolve().parent.parent / "assets" / "fonts" / "jetbrains-mono-2.304.woff2"

UNICODES = (
    "U+0020-007E,U+00A0-017F,U+0192,U+02C6-02DC,U+2000-206F,U+20AC,U+2122,"
    "U+2190-21FF,U+2200-22FF,U+2300-23FF,U+2500-259F,U+25A0-25FF,U+2600-26FF,"
    "U+2700-27BF,U+E0A0-E0D4"
)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    subset.main([
        sys.argv[1],
        f"--unicodes={UNICODES}",
        # No code ligatures: they would merge runs like `==` inside the art.
        "--layout-features=kern,mark,mkmk,ccmp,locl",
        "--flavor=woff2",
        f"--output-file={OUT}",
    ])
    print(f"Wrote {OUT}")
