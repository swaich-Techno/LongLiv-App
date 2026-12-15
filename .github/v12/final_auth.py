"""Apply the narrow v1.2 auth migration and rotate only the eight synthetic passwords.
No credentials, aliases or passwords are logged. The encrypted handover is written
before each demo account is updated so a transient failure remains recoverable.
"""
from pathlib import Path
import hashlib
import json
import os
import re
import secrets
import subprocess
from urllib import error, request
from inspect_staging import api, sql, inspect, REF
from urllib.parse import urlsplit

def require(ok, message):
    if not ok:
        raise SystemExit(message)

def go(path, method, body, headers):
    req = request.Request('https://'+REF+'.supabase.co'+path, data=json.dumps(body).encode(),
        headers={'Content-Type':'application/json', **headers}, method=method)
    try:
        with request.urlopen(req,timeout=20) as response:
            return json.load(response) if response.status != 204 else {}
    except error.HTTPError as e:
        raise SystemExit('Auth API status '+str(e.code)) from None

inspect()
migration=Path('connected/v12/oauth.sql').read_text()
revision=hashlib.sha256(migration.encode()).hexdigest()
applied=sql("select sha256 from ll120.migrations where filename='oauth120'")
if not applied:
    api('/database/migrations',{'name':'longliv_v120_google_pkce',
     'query':"set local lock_timeout='5s';\n"+migration+
      f"\ninsert into ll120.migrations(filename,sha256) values('oauth120','{revision}');"})
require(sql("select sha256 from ll120.migrations where filename='oauth120'")==[{'sha256':revision}],'Unexpected auth revision')

origin='https://longliv-assist-v12.vercel.app'
wanted={origin+'/auth/callback',origin+'/auth/android/assist',origin+'/auth/android/management'}
config=api('/config/auth')
require(config.get('external_google_enabled') is True,'Google provider is not enabled')
require(config.get('external_email_enabled') is True,'Email provider is not enabled')
raw=config.get('uri_allow_list') or ''
require(isinstance(raw,str),'Unexpected redirect configuration')
entries={value for value in raw.split(',') if value}
# Preserve redirects for every previous origin. The existing v1.2 root remains
# for email registration. New routes are precise paths and have no wildcards.
entries |= wanted
updated=','.join(sorted(entries))
if updated!=raw: api('/config/auth',{'uri_allow_list':updated},'PATCH')
require(wanted <= set((api('/config/auth').get('uri_allow_list') or '').split(',')),'Callback verification')
print('PASS Google and Email providers enabled with three exact new callback URLs',flush=True)

keys=api('/api-keys?reveal=true')
service=next(k['api_key'] for k in keys if k['name']=='service_role' and k['type']=='legacy')
anon=next(k['api_key'] for k in keys if k['name']=='anon' and k['type']=='legacy')
selected=sql("""select u.id::text,u.email,r.role,u.raw_app_meta_data->>'prototype_v11' tag
 from auth.users u join ll120.profiles p using(id) join ll120.user_roles r using(id)
 where u.email_confirmed_at is not null and p.active
 and u.raw_app_meta_data->>'prototype_v11' in ('client1','client2','care','physio','driver','taxi','admin','super')
 order by tag""")
names={'client1':'Client Test 01','client2':'Client Test 02','care':'Day Care Helper','physio':'Physiotherapist',
'driver':'Driver only','taxi':'Driver with taxi','admin':'Gurpreet — Admin','super':'Harkirat — Super Admin'}
roles={'client1':'client','client2':'client','care':'provider','physio':'provider','driver':'provider','taxi':'provider','admin':'admin','super':'super'}
require(len(selected)==8 and set(row['tag'] for row in selected)==set(names),'Unexpected synthetic roster')
for account in selected:
    require(account['role']==roles[account['tag']] and re.fullmatch('[0-9a-f-]{36}',account['id'])
      and re.fullmatch('ll11-[a-z0-9-]+@longliv\\.test',account['email']),'Non-synthetic row refused')
    account.update(name=names[account['tag']],password='Ll12-'+secrets.token_hex(26)+'Z7')
vault=Path(os.environ['RUNNER_TEMP'],'private-credentials.bin')
sealed=subprocess.run(['openssl','cms','-encrypt','-binary','-aes-256-gcm','-outform','DER','.github/v12/credential-recipient.crt'],
    input=json.dumps(selected).encode(),capture_output=True,check=True).stdout
vault.write_bytes(sealed)
for account in selected:
    go('/auth/v1/admin/users/'+account['id'],'PUT',{'password':account['password']},{'Authorization':'Bearer '+service,'apikey':service})
    session=go('/auth/v1/token?grant_type=password','POST',{'email':account['email'],'password':account['password']},{'apikey':anon})
    require(session.get('user',{}).get('id')==account['id'],'Synthetic sign-in returned a different identity')
    print('PASS protected synthetic sign-in',account['tag'],flush=True)
print('PASS all eight synthetic identities retained and verified',flush=True)
