"""Owner-side temporary test delivery. No keystore or second-factor seed leaves Cloud.
Run only for a reviewed SHA and its trusted GitHub Actions public certificate.
"""
import base64, hashlib, hmac, json, os, subprocess, sys, time
from pathlib import Path
from urllib import request
cert,run,sha=sys.argv[1:]
subject=subprocess.check_output(['openssl','x509','-noout','-subject','-nameopt','RFC2253','-in',cert],text=True).strip()
assert subject=='subject=CN='+run+'-'+sha
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==sha
assert not subprocess.check_output(['git','status','--porcelain','--','.github/v111','.github/workflows/acceptance.yml'])
private=Path(os.environ['ACCEPTANCE_PRIVATE'])
users=json.loads((Path(os.environ['PRIVATE_DIR'])/'users.json').read_text())
seed=base64.b32decode(json.loads((private/'factors.json').read_text())['admin'])
def otp(step):
    h=hmac.digest(seed,step.to_bytes(8,'big'),'sha1')
    offset=h[-1]&15
    return str((int.from_bytes(h[offset:offset+4],'big')&0x7fffffff)%1000000).zfill(6)
start=int(time.time()//30)
payload={'run':int(run),'sha':sha,'client1':users['client1'],'admin':users['admin'],
 'windows':{str(i):otp(i) for i in range(start,start+21)}}
sealed=subprocess.run(['openssl','cms','-encrypt','-aes-256-gcm','-binary','-outform','DER',cert],
    input=json.dumps(payload).encode(),capture_output=True,check=True).stdout
body=json.dumps(dict(proof=(private/'relay').read_text(),job=int(run),payload=base64.b64encode(sealed).decode())).encode()
class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
req=request.Request('https://pwlusueiytnuvzmkfimt.supabase.co/rest/v1/rpc/ll111_stage_envelope',data=body,
    headers={'apikey':os.environ['SUPABASE_ANON_KEY'],'Content-Type':'application/json'})
with request.build_opener(NoRedirect).open(req,timeout=35) as res:
    assert json.load(res) is True
print('PASS runner-bound ciphertext stored for this run')
