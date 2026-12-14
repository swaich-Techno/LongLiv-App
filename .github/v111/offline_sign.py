from pathlib import Path
import hashlib,json,base64,zlib,os,subprocess
# Run in a private owner-controlled Cloud directory after reviewing the build.
# ANDROID_HOME, JAVA_HOME and SIGNING_HOME are paths only.
root=Path(os.environ['SIGNING_HOME']).resolve()
assert not root.is_relative_to(Path.cwd().resolve())
assert not (root/'private').stat().st_mode & 0o077
(root/'delivery').mkdir(exist_ok=True)
tools=os.environ['ANDROID_HOME']+'/build-tools/36.0.0/'
certificate=subprocess.check_output([os.environ['JAVA_HOME']+'/bin/keytool','-exportcert','-alias','longliv-stage','-keystore',root/'private/LongLiv-staging.p12','-storepass:file',root/'private/storepass'])
assert hashlib.sha256(certificate).hexdigest()==json.loads(Path("connected/v111/pins.json").read_text())["certificate"]
for flavor,title in [('assist','LongLiv_Assist'),('management','LL_Management')]:
    [src]=(root/'unsigned').rglob('*'+flavor+'-release-unsigned.apk')
    apk=root/'delivery'/(title+'_v1.1.1.apk')
    subprocess.run([tools+'apksigner','sign','--alignment-preserved','true','--ks',root/'private/LongLiv-staging.p12','--ks-pass','file:'+str(root/'private/storepass'),'--ks-key-alias','longliv-stage','--v1-signing-enabled','false','--v2-signing-enabled','true','--v3-signing-enabled','true','--v4-signing-enabled','false','--out',apk,src],check=True)
    subprocess.run([tools+'apksigner','verify','--verbose','--print-certs',apk],check=True)
    raw=src.read_bytes(); dest=apk.read_bytes()
    assert raw[-22:-18]==b'PK\x05\x06' and raw[-2:]==bytes(2)
    offset=int.from_bytes(raw[-6:-2],'little')
    block=dest[offset:offset+len(dest)-len(raw)]
    assert raw[:offset]+block+raw[offset:-6]+(offset+len(block)).to_bytes(4,'little')+raw[-2:]==dest
    meta=dict(unsigned=hashlib.sha256(raw).hexdigest(),signed=hashlib.sha256(dest).hexdigest(),offset=offset,block=base64.b64encode(zlib.compress(block)).decode())
    print(title,meta['signed'],len(block))
    Path('.github/v111',flavor+'.json').write_text(json.dumps(meta,indent=2)+'\n')
