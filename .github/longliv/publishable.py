"""Seal only the public app key. Never include secret or service role keys."""
import json, subprocess
from pathlib import Path
from inspect_staging import api, REF

def seal(role,obj):
    assert role in ('publish','provider','client','admin','super','outsider')
    if role=='publish':
        assert isinstance(obj,str) and obj.startswith('sb_publishable_') and '*' not in obj
    else:
        assert set(obj) in ({'email','password'},{'email','password','id'}) and obj['email'].endswith('@longliv.test')
    here=Path(__file__).parent
    box=subprocess.run(['openssl','pkeyutl','-encrypt','-pubin','-inkey',str(here/'handover.pub'),'-pkeyopt','rsa_padding_mode:oaep','-pkeyopt','rsa_oaep_md:sha256'],input=json.dumps(obj).encode(),capture_output=True,check=True).stdout
    Path('sealed').mkdir(exist_ok=True)
    Path('sealed',role+'.bin').write_bytes(box)

if __name__=='__main__':
    keys=api('/api-keys?reveal=false')
    key=next(k['api_key'] for k in keys if k['type']=='publishable')
    if '*' in key:
        key=api('/api-keys/'+next(k['id'] for k in keys if k['type']=='publishable')+'?reveal=true')['api_key']
    seal('publish',key)
    print('STAGE sealed public app key for deployment')
