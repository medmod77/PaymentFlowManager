"""Packs the staged installer payload folder into a ZIP file.

Usage:
    python scripts/make_payload.py build/payload build/pfm-payload.zip
"""

import os
import sys
import zipfile

if len(sys.argv) != 3:
    print("usage: make_payload.py <source-dir> <output-zip>")
    raise SystemExit(2)

src = sys.argv[1]
out = sys.argv[2]

os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    count = 0
    for root, _dirs, files in os.walk(src):
        for name in files:
            full = os.path.join(root, name)
            rel = os.path.relpath(full, src)
            arc = rel.replace(os.sep, "/")
            z.write(full, arc)
            count += 1

size = os.path.getsize(out)
print("entries=%d size=%d bytes" % (count, size))
