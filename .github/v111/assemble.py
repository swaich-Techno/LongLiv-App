"""Apply the detached APK signature data without exporting the keystore to CI."""
from pathlib import Path
import hashlib, json, zlib, base64
root=Path('.github/v111')
for flavor,title in [('assist','LongLiv_Assist'),('management','LL_Management')]:
    meta=json.loads((root/(flavor+'.json')).read_text())
    [src]=Path('unsigned').rglob('*'+flavor+'-release-unsigned.apk')
    raw=src.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==meta['unsigned']
    offset=meta['offset']
    block=zlib.decompress(base64.b64decode(meta['block']))
    dest=raw[:offset]+block+raw[offset:-6]+(offset+len(block)).to_bytes(4,'little')+raw[-2:]
    assert hashlib.sha256(dest).hexdigest()==meta['signed']
    Path('packages',title+'_v1.1.1.apk').write_bytes(dest)
    print('PASS verified signed package',title,meta['signed'])
