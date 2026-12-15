"""Apply public signing blocks to the exact CI inputs. No private key in Actions."""
from pathlib import Path
import hashlib
import json
import zlib
import base64
for title in ('LongLiv_Assist','LL_Management'):
 meta=json.loads(Path('.github/v12',title+'.public-signature.json').read_text())
 src=Path('unsigned',title+'_v1.2-unsigned.apk')
 raw=src.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==meta['unsigned']
 offset=meta['offset']
 block=zlib.decompress(base64.b64decode(meta['block']))
 signed=raw[:offset]+block+raw[offset:-6]+(offset+len(block)).to_bytes(4,'little')+raw[-2:]
 assert hashlib.sha256(signed).hexdigest()==meta['signed']
 Path('packages',title+'_v1.2.apk').write_bytes(signed)
