#!/usr/bin/env python3
"""Genera src/pipeline/classiUnicode.generated.ts.

Il codice di riferimento è in Python, dove \\w e \\s sono Unicode (lettere
accentate comprese). In JavaScript \\w è solo ASCII. Questo script ricava da Python
gli insiemi esatti di caratteri, così il porting usa le stesse classi.
"""
import re, sys
from pathlib import Path

def ranges(pattern):
    rx = re.compile(pattern); out = []; start = None
    for cp in range(0x110000):
        ok = not (0xD800 <= cp <= 0xDFFF) and rx.match(chr(cp)) is not None
        if ok and start is None: start = cp
        if not ok and start is not None: out.append((start, cp - 1)); start = None
    if start is not None: out.append((start, 0x10FFFF))
    return ''.join(f'\\\\u{{{a:X}}}' if a == b else f'\\\\u{{{a:X}}}-\\\\u{{{b:X}}}' for a, b in out)

dest = Path(__file__).resolve().parent.parent / 'src/pipeline/classiUnicode.generated.ts'
dest.write_text(
    '// File generato da scripts/genera_classi_unicode.py: non modificare a mano.\n'
    f'// Python {sys.version.split()[0]}, Unicode {__import__("unicodedata").unidata_version}.\n'
    f"export const WORD = '{ranges(r'\w')}';\n"
    f"export const SPACE = '{ranges(r'\s')}';\n", encoding='utf-8')
print(dest, dest.stat().st_size, 'byte')
