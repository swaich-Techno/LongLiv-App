"""One clean runner, no real identity, no database administration credential."""
from urllib import request, error
import json, secrets

# This nonexistent identity exercises the gateway counter only. No registration.
email = 'empty-limiter-' + secrets.token_hex(12) + '@longliv.test'
body = json.dumps(dict(op='login', native=True, d=dict(email=email,password=''))).encode()
for n in range(1,7):
    req=request.Request('https://longliv-connected-v1.vercel.app/api', data=body,
                        headers={'Content-Type':'application/json'})
    try:
        request.urlopen(req, timeout=30)
    except error.HTTPError as response:
        if n<6 and response.code==401:
            print('STAGE unauthenticated check',n,'HTTP',response.code)
            continue
        if n==6 and response.code==429 and 0<int(response.headers.get('retry-after','0'))<=900:
            print('STAGE PASS clean network sixth attempt HTTP 429, Retry-After',response.headers['retry-after'])
            continue
    raise SystemExit('STAGE unexpected gateway result')
