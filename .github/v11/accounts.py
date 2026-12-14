"""One-time temporary synthetic identities, never write account details to workflow logs."""
from pathlib import Path
import hashlib,hmac,os,secrets,subprocess,json,uuid
from urllib import request,error
ORIGIN='https://longliv-assist-v11.vercel.app'
ROSTER=[
 ('client1','Client Test 01','client',''),
 ('client2','Client Test 02','client',''),
 ('care','Day Care Helper Test','provider','Day Care Helper'),
 ('physio','Physiotherapist Test','provider','Physiotherapy'),
 ('taxi','Driver With Taxi Test','provider','Driver with taxi'),
 ('driver','Driver Only Test','provider','Driver only'),
 ('admin','Admin Test — Partner 2','admin',''),
 ('super','Super Admin Test — Partner 1','super','')]
def account(seed,alias):
    def derive(key):return hmac.new(seed,(key+'/'+alias).encode(),hashlib.sha256).hexdigest()
    return {'email':'ll11-'+alias+'-'+derive('mail')[:12]+'@longliv.test','password':derive('password')[:36]+'Za7'}
class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def post(url,body,headers=None):
    req=request.Request(url,headers={'Content-Type':'application/json',**(headers or {})},data=json.dumps(body).encode())
    try:
        with request.build_opener(NoRedirect).open(req,timeout=45) as res:return json.load(res)
    except error.HTTPError as exc:
        raise SystemExit('STAGE provisioning call HTTP '+str(exc.code)) from None
def provision():
    from inspect11 import inventory,require,api,sql
    from inspect_staging import REF
    require(inventory()['installed'],'missing v11 scope')
    require(sql("select count(*) n from ll11.profiles")[0]['n']==0,'already populated, do not seed twice')
    assert not sql("select 1 from auth.users where email like 'll11-%@longliv.test'")
    admin=next(k['api_key'] for k in api('/api-keys?reveal=true') if k['type']=='legacy' and k['name']=='service_role')
    seed=secrets.token_bytes(48)
    # Only a single RSA-OAEP envelope leaves the runner. No account file,
    # usernames or passwords ever enter the artifact or Git.
    box=subprocess.run(['openssl','pkeyutl','-encrypt','-pubin','-inkey',str(Path(__file__).with_name('handover.pub')),
        '-pkeyopt','rsa_padding_mode:oaep','-pkeyopt','rsa_oaep_md:sha256'],input=seed,capture_output=True,check=True).stdout
    assert len(box)==512
    Path(os.environ['RUNNER_TEMP'],'capsule.bin').write_bytes(box)
    Path('/dev/shm/ll11-seed').write_bytes(seed)
    updates=[]
    for alias,label,role,service in ROSTER:
        creds=account(seed,alias)
        body={**creds,'email_confirm':True,'user_metadata':{'workspace':'provider' if service else 'client','cohort':'practical11'},'app_metadata':{'prototype_v11':alias}}
        obj=post('https://'+REF+'.supabase.co/auth/v1/admin/users',body,{'Authorization':'Bearer '+admin,'apikey':admin})
        require(obj['email']==creds['email'],'auth identity')
        key=str(uuid.UUID(obj['id']))
        updates.append(f"update ll11.profiles set name='{label}' where id='{key}';")
        if service:
            updates.append(f"""insert into ll11.providers(id,service,fee,experience,radius,daily)
              select '{key}',id,100000,0,1,false from ll11.services where title='{service}';""")
        if role in ('admin','super'):
            partner='Gurpreet Singh Benipal' if role=='admin' else 'Harkirat Singh'
            updates.append(f"""update ll11.user_roles r set role='{role}',partner='{partner}' from auth.users u
            where r.id='{key}' and r.id=u.id and r.role='client' and u.raw_app_meta_data->>'prototype_v11'='{alias}' and u.email_confirmed_at is not null;""")
        print('STAGE created',alias,flush=True)
    updates.append("""do $$begin if (select count(*) from ll11.user_roles where partner is not null)<>2
      or (select count(distinct service) from ll11.providers where not verified)<>4
      or exists(select from ll11.profiles join ll.profiles using(id))
      then raise exception 'Invalid site isolation';end if;end$$;""")
    api('/database/migrations',{'name':'longliv_practical_roster','query':'\n'.join(updates)})
    print('STAGE independent workspace seats and four pending categories',flush=True)

def verify_login(seed):
    for alias,label,role,service in ROSTER:
        mode=role in ('admin','super')
        data=post(ORIGIN+'/api',dict(op='login',d=account(seed,alias),native=True,management=mode))
        assert data['me']['name']==label and data['me']['role']==role
        assert not any(data[k] for k in ('bookings','payouts','journal','ledger','lab','orders','requests','complaints','locations'))
        assert not data['upiReady'] and data['mode']=='Simulation'
        if service:
            assert data['providers'][0]['title']==service and not data['providers'][0]['verified']
        if mode:
            assert not any(data[k] for k in ('versions','settlements','collections'))
            assert all(all(row[k]==0 for k in ('net','allocation','simulated','verified','payouts','liabilities','gross')) for row in data['balances'])
        print('STAGE PASS authenticated, clean totals',alias,flush=True)
        # These are one-hour credentials in an isolated runner. Sign out without
        # creating test notifications by using the official Auth logout endpoint.
        from inspect_staging import api,REF
        pub=next(k['api_key'] for k in api('/api-keys?reveal=false') if k['type']=='publishable')
        req=request.Request('https://'+REF+'.supabase.co/auth/v1/logout?scope=local',headers={'Authorization':'Bearer '+data['token'],'apikey':pub},data=b'')
        with request.build_opener(NoRedirect).open(req,timeout=30) as res:assert res.status in [200,204]

if __name__=='__main__':
    os.umask(0o077)
    provision()
    verify_login(Path('/dev/shm/ll11-seed').read_bytes())
