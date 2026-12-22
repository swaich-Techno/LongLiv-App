"""Apply public signing blocks to the exact CI inputs. No private key in Actions."""
from pathlib import Path
import hashlib
import json
import zlib
import base64
import sys
version = sys.argv[1] if len(sys.argv) == 2 else '1.2'
signature_suffix = {
    '1.2': '.public-signature.json',
    '1.2.1': '.121-signature.json',
    '1.2.2': '.122-signature.json',
    '1.3': '.130-signature.json',
    '1.3.2': '.132-signature.json',
    '1.3.1': '.131-signature.json',
}[version]
for title in ('LongLiv_Assist','LL_Management'):
 meta=json.loads(Path('.github/v12',title+signature_suffix).read_text())
 src=Path('unsigned',f'{title}_v{version}-unsigned.apk')
 raw=src.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==meta['unsigned']
 offset=meta['offset']
 block=zlib.decompress(base64.b64decode(meta['block']))
 signed=raw[:offset]+block+raw[offset:-6]+(offset+len(block)).to_bytes(4,'little')+raw[-2:]
 assert hashlib.sha256(signed).hexdigest()==meta['signed']
 Path('packages',f'{title}_v{version}.apk').write_bytes(signed)
