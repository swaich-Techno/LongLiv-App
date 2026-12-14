"""New isolated acceptance schema. Reuse business rules without mutating old ledgers."""
from pathlib import Path
import re, json, hashlib, runpy
root=Path("connected/v111")
pins=json.loads((root/"pins.json").read_text())
def render():
    src=runpy.run_path('.github/v11/bundle.py')['render']()
    assert hashlib.sha256((src+'\n').encode()).hexdigest()=='c0111071e0957d2e9bdab85f02f2402b66f0bace0ab8b66d96e2b0a83d978092'
    src=src[:src.index('-- The original trigger')]+src[src.index('create table collection_profiles'):]
    src=src.replace("'archive','collection_profiles'","'collection_profiles'")
    src=src.replace('ll11','ll111').replace('longliv11-','longliv111-').replace('practical11','acceptance111')
    src=re.sub(r"gateway_keys\(digest\) values\('[0-9a-f]+'\)", "gateway_keys(digest) values('"+pins['gateway']+"')",src)
    src=src.replace("public.ll111_authorize_session","ll111.password_grant")
    src=src.replace("grant execute on function ll111.password_grant(text) to authenticated;","")
    # Every position and tracking session belongs to the granting login.
    src=src.replace("insert into tracking_sessions(shift) values(sid)", "insert into tracking_sessions(shift,login) values(sid,(current_setting('request.jwt.claims',true)::json->>'session_id')::uuid)")
    src=src.replace("and t.stopped is null and h.id=x","and t.stopped is null and t.login=(current_setting('request.jwt.claims',true)::json->>'session_id')::uuid and h.id=x")
    return src+'\n'+(root/'assurance.sql').read_text().replace('RELAY_DIGEST',pins['relay'])
if __name__=='__main__':print(render())
