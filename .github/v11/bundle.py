"""Render an isolated schema from the pinned v1 business migrations. Never replay v1."""
from pathlib import Path
import re,hashlib
def render():
    parts=[]
    for p in sorted(Path('connected/db').glob('00[1-9]_*.sql')):
        body=re.sub('(?im)^(?:begin|commit);\\s*$', '',p.read_text())
        body=re.sub(r'\bll(?=\b|_)','ll11',body)
        body=body.replace('longliv-staging-expire','longliv11-staging-expire').replace('longliv-session-expiry','longliv11-session-expiry')
        body=body.replace("begin\n insert into profiles(id)", """begin
 if new.raw_user_meta_data->>'cohort' is distinct from 'practical11' then return new; end if;
 insert into profiles(id)""")
        body=body.replace('public.ll11_action','ll11.base_action').replace('public.ll11_read','ll11.base_read')
        body=body.replace('grant execute on function ll11.base_action to authenticated;', '').replace('grant execute on function ll11.base_read to authenticated;', '')
        body=body.replace("if (d->'checks') is distinct from '[true,true,true,true,true,true]'::jsonb or", "if d->>'scope' is distinct from 'simulation' or")
        body=body.replace("values(x,u,d->'checks')","values(x,u,'{\"scope\":\"simulation\",\"documents\":false}'::jsonb)")
        body=body.replace("when t.started<=now()", "when t.attempts=0 or t.started<=now()")
        body=body.replace("default 'Member' check(name ~ '^[^0-9@+]{1,48}$')","default 'Prototype member' check(name ~ '^[^0-9@+]{1,48}$' or name in ('Client Test 01','Client Test 02','Admin Test — Partner 2','Super Admin Test — Partner 1'))")
        parts.append(body)
    assert len(parts)==9
    parts.append("insert into ll11.gateway_keys(digest) values('e69bcfec87d3decf66723c887bc1bc89b0506e6a77cd0c53f7fc63955ff71963');")
    parts.extend(p.read_text() for p in sorted(Path('connected/v11').glob('*.sql')))
    return '\n'.join(parts)
if __name__=='__main__':print(render())
