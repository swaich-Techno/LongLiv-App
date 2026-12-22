"""Sign verified CI APKs offline and export public detached signature blocks."""
from pathlib import Path
import hashlib
import json
import base64
import zlib
import os
import subprocess
import sys

root=Path(os.environ['LONGLIV_SIGNING_DIR']).resolve()
assert not root.is_relative_to(Path.cwd().resolve())
assert root.stat().st_mode & 0o077 == 0
manifest=json.loads(Path('connected/v12/android-signing.json').read_text())
certificate=subprocess.check_output(['keytool','-exportcert','-alias','longliv-stage12',
 '-keystore',root/'LongLiv-stage12.p12','-storepass:file',root/'passphrase'])
assert hashlib.sha256(certificate).hexdigest()==manifest['sha256']
version = sys.argv[1] if len(sys.argv) == 2 else '1.2'
signature_suffix = {
    '1.2': '.public-signature.json',
    '1.2.1': '.121-signature.json',
    '1.2.2': '.122-signature.json',
    '1.3': '.130-signature.json',
    '1.3.2': '.132-signature.json',
    '1.3.1': '.131-signature.json',
}[version]
artifact=root/f'LongLiv-{version}-unsigned-candidates'
kit=root/'LongLiv-Android-SDK-signature-verifier'/'apksigner.jar'
subprocess.run(['sha256sum','-c','SHA256SUMS'],cwd=artifact,check=True)
outputs=Path(os.environ['LONGLIV_APK_DELIVERY'])
outputs.mkdir(parents=True,exist_ok=True)
for title in ('LongLiv_Assist','LL_Management'):
 src=artifact/(f'{title}_v{version}-unsigned.apk')
 dst=outputs/(f'{title}_v{version}.apk')
 signing=['java','-jar',kit]
 subprocess.run([*signing,'sign','--alignment-preserved','true','--ks',root/'LongLiv-stage12.p12',
  '--ks-pass','file:'+str(root/'passphrase'),'--ks-key-alias','longliv-stage12','--min-sdk-version','24',
  '--v1-signing-enabled','false','--v2-signing-enabled','true','--v3-signing-enabled','true',
  '--v4-signing-enabled','false','--out',dst,src],check=True)
 result=subprocess.check_output([*signing,'verify','--min-sdk-version','24','--verbose','--print-certs',dst],text=True)
 assert 'Verified using v2 scheme (APK Signature Scheme v2): true' in result
 assert 'Verified using v3 scheme (APK Signature Scheme v3): true' in result
 assert 'certificate SHA-256 digest: '+manifest['sha256'] in result
 raw=src.read_bytes()
 signed=dst.read_bytes()
 assert raw[-22:-18]==b'PK\x05\x06' and raw[-2:]==bytes(2)
 offset=int.from_bytes(raw[-6:-2],'little')
 block=signed[offset:offset+len(signed)-len(raw)]
 assert raw[:offset]+block+raw[offset:-6]+(offset+len(block)).to_bytes(4,'little')+raw[-2:]==signed
 metadata=dict(unsigned=hashlib.sha256(raw).hexdigest(),signed=hashlib.sha256(signed).hexdigest(),offset=offset,
   block=base64.b64encode(zlib.compress(block)).decode())
 Path('.github/v12',title+signature_suffix).write_text(json.dumps(metadata,indent=2)+'\n')
 (outputs/(title+'_signature.txt')).write_text(result)
 print('PASS v2 and v3 signatures',dst.name,metadata['signed'])
