"""One negative-policy fixture isolated from real or demonstration users."""
import json, os
from urllib import request,error
class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
# Reserved test address, unique per run, never provisioned. No password guessing.
form={'op':'login','native':True,'management':False,'d':{
    'email':'absent-'+str(int(os.environ['GITHUB_RUN_ID']))+'@longliv.test',
    'password':''}}
for i in range(1,7):
    req=request.Request("https://longliv-assist-v111.vercel.app/api",
        data=json.dumps(form).encode(), headers={'Content-Type':'application/json'})
    try:
        request.build_opener(NoRedirect).open(req,timeout=45)
        raise SystemExit("Unexpected login response")
    except error.HTTPError as e:
        print("ACCEPT negative test",i,e.code,flush=True)
        if i<6: assert e.code==401
        else:
            assert e.code==429 and 0<int(e.headers.get('Retry-After','0'))<=900
            print("PASS persistent gateway lock and Retry-After",e.headers['Retry-After'])
