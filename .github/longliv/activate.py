"""Provision the four demonstration roles and one non-privileged RLS test."""
import hashlib, secrets, subprocess, uuid
from pathlib import Path
from inspect_staging import api, sql, inspect, request, error, json, REF, NoRedirect

origin='https://longliv-connected-v1.vercel.app'
here=Path(__file__).parent
info=inspect()
assert info['ll_exists'] and info['public_tables']==1 and not info['users']
assert {i['filename']:i['sha256'] for i in sql("select * from ll.migrations")}=={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in Path('connected/db').glob('0*.sql')}
stats=sql("""select count(*) tables,count(*) filter(where rowsecurity) protected,
 (select count(*) from ll.migrations) migrations,
 (select count(*) from cron.job where jobname='longliv-staging-expire') expiry_jobs
 from pg_tables where schemaname='ll' or (schemaname='public' and tablename='ll_notifications')""")[0]
assert stats['tables']==stats['protected'] and stats['expiry_jobs']==1
print("STAGE database",stats,flush=True)
cfg=api('/config/auth',{'site_url':origin,'external_email_enabled':True,'mailer_autoconfirm':False},'PATCH')
assert cfg['site_url'].rstrip('/')==origin and not cfg['mailer_autoconfirm']
try:
    cfg=api('/config/auth',{'hook_password_verification_attempt_enabled':True,'hook_password_verification_attempt_uri':'pg-functions://postgres/public/ll_password_check'},'PATCH')
    print("STAGE password hook",cfg.get("hook_password_verification_attempt_enabled"),flush=True)
except SystemExit:
    print("STAGE password hook unavailable. No plan changes.",flush=True)

keys=api('/api-keys?reveal=true')
publish=next(k['api_key'] for k in keys if k['type']=='publishable')
assert publish.startswith('sb_publishable_') and '*' not in publish
admin=next(k['api_key'] for k in keys if k['name']=='service_role' and k['type']=='legacy')
assert admin.startswith('eyJ') and '*' not in admin
def seal(role,obj):
    # Only a public client key and newly generated synthetic test logins are eligible.
    box=subprocess.run(['openssl','pkeyutl','-encrypt','-pubin','-inkey',str(here/'handover.pub'),'-pkeyopt','rsa_padding_mode:oaep','-pkeyopt','rsa_oaep_md:sha256'],input=json.dumps(obj).encode(),capture_output=True,check=True).stdout
    Path('sealed',role+'.bin').write_bytes(box)
Path('sealed').mkdir()
seal('publish',publish)
ids={}
for role in ['client','provider','admin','super','outsider']:
    creds={'email':f'demo-{role}-{secrets.token_hex(7)}@longliv.test','password':secrets.token_urlsafe(30)}
    seal(role,creds)
    payload={**creds,'email_confirm':True,'user_metadata':{'workspace':'provider' if role=='provider' else 'client'}}
    req=request.Request(f"https://{REF}.supabase.co/auth/v1/admin/users",headers={'apikey':admin,'Authorization':'Bearer '+admin,'Content-Type':'application/json'},data=json.dumps(payload).encode())
    try:
        with request.build_opener(NoRedirect).open(req,timeout=25) as res:
            user=json.load(res)
    except error.HTTPError as ex:
        raise SystemExit("STAGE synthetic account creation HTTP "+str(ex.code)) from None
    assert user['email']==creds['email']
    ids[role]=str(uuid.UUID(user['id']))
    seal(role,dict(creds,id=ids[role]))
    print('STAGE created synthetic',role,flush=True)
api('/database/migrations',{'name':'longliv_demo_seats','query':f"""
update ll.user_roles set role='admin',partner='Gurpreet Singh Benipal' where id='{ids["admin"]}' and role='client';
update ll.user_roles set role='super',partner='Harkirat Singh' where id='{ids["super"]}' and role='client';
"""})
print("STAGE verified roles",sql("select role,count(*) n from ll.user_roles r join auth.users u on r.id=u.id where email_confirmed_at is not null group by role"),flush=True)
