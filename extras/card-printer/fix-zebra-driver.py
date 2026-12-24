#!/usr/bin/env python3
"""Make a corrected copy of Zebra's 2018 Linux filter for the ZC100/300 (rastertojg).

  fix-zebra-driver.py /usr/lib/cups/filter/rastertojg OUTPUT

ExtractKFromRGB(), which moves pure black pixels to the black (K) ribbon panel,
walks the picture as one long run of 3-byte pixels.  Each 1006-pixel row really
takes 3020 bytes (3018 plus 2 of padding), so two rows out of three are read
misaligned: black text gets ragged edges and colored specks, and thin strokes
vanish.  The replacement (fix-zebra-driver.s) walks row by row.

The two calls are also changed to leave the color under the black in place
instead of erasing it, for a deeper black.

The input file is never changed, and any other version of it is refused.
"""
import hashlib
import sys

EXPECTED = '2d41342b25a752150c10da03d9a6e10ca1818e0e2d4e4eabcb1396dc912969de'
FUNC_START, FUNC_END = 0xc794, 0xc902
ERASE_FLAGS = (0x102b1, 0x107dc)  # mov $1,%ecx before each call

CODE = bytes.fromhex(
    '554889e55341544155415631c04885f60f848b000000448ba7f40200004889f34c63'
    'ea4189ce4c89ef48b8103e400000000000ffd04889c74989c04c89e9b8ff000000fc'
    'f3aa478d4c64034183e1fc4531d24d89d34489e1498d43034c39e87f3d420fb7041b'
    '420a441b0285c0751f6643c70418000043c6441802004584f6740d6642c7041bffff'
    '42c6441b02ff4983c303ffc975c24d01ca4d39ea7cb44c89c0415e415d415c5b5dc3'
)

if len(sys.argv) != 3 or sys.argv[1] == sys.argv[2]:
    sys.exit(__doc__)
data = bytearray(open(sys.argv[1], 'rb').read())
if hashlib.sha256(data).hexdigest() != EXPECTED:
    sys.exit('Not the version of rastertojg this fix was made for; nothing written.')
data[FUNC_START:FUNC_END] = CODE.ljust(FUNC_END - FUNC_START, b'\x90')
for at in ERASE_FLAGS:
    assert data[at:at + 5] == b'\xb9\x01\x00\x00\x00'
    data[at + 1] = 0
open(sys.argv[2], 'wb').write(data)
