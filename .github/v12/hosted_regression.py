"""Run financial and OAuth alias regression within a rolled-back hosted SQL transaction."""
from pathlib import Path
import re
from bundle import render
from inspect_staging import inspect,sql,api

def rename(value):
    return value.replace('ll120','ll120_ci').replace('longliv_v12','longliv_v12_ci').replace('longliv120-', 'longliv120-ci-')
def fixture(path):
    return re.sub(r'(?m)^(?:begin|rollback);\s*$', '', Path(path).read_text())

inspect()
assert sql("select to_regnamespace('ll120_ci') is null and to_regnamespace('longliv_v12_ci') is null as clean")==[{'clean':True}]
bundle=rename(render('a'*64))
ops=rename(fixture('connected/tests/operations12.sql'))
oauth=rename(Path('connected/v12/oauth.sql').read_text())
auth_test=rename(fixture('connected/tests/oauth12.sql'))
calendar=rename("""do $$
declare anchor date:='2026-01-05'; day int;
begin
 for day in 0..27 loop
  if ll120.turn(anchor+day,anchor,1) is distinct from (1+day%2) then raise exception 'Rotation drift';end if;
 end loop;
 if ll120.ist('2026-01-05 18:29:59+00')<>anchor or ll120.ist('2026-01-05 18:30:00+00')<>anchor+1
 then raise exception 'IST midnight boundary';end if;
end$$;""")
query="begin;\nset local lock_timeout='5s';\n"+bundle+"\nsavepoint billing;\n"+ops+calendar
query+="\nrollback to billing;\n"+oauth+auth_test+"\nrollback;"
api('/database/query',{'query':query})
assert sql("select to_regnamespace('ll120_ci') is null and to_regnamespace('longliv_v12_ci') is null as clean")==[{'clean':True}]
counts=sql("select (select count(*) from ll120.bookings) bookings,(select count(*) from ll120.financial_journals) journals")[0]
print('PASS hosted rollback of dispatch, payouts, maker-checker, lab commission, scope, Google alias security and IST parity',flush=True)
print('Hosted staging counts after rollback',counts,flush=True)

# Only on the expressly authorised v1.2 staging project, after rollback tests pass.
import hashlib
approved=Path('connected/v12/pilot-approval.sql').read_text()
revision=hashlib.sha256(approved.encode()).hexdigest()
if not sql("select sha256 from ll120.migrations where filename='pilot_localities_120'"):
    api('/database/migrations',{'name':'longliv_v120_pilot_localities',
      'query':"set local lock_timeout='5s';\n"+approved+
       f"\ninsert into ll120.migrations(filename,sha256) values('pilot_localities_120','{revision}');"})
assert sql("select sha256 from ll120.migrations where filename='pilot_localities_120'")==[{'sha256':revision}]
result=sql("""select
 (select count(*) from longliv_v12.service_localities where version=2) localities,
 (select status from longliv_v12.service_zone_versions where version=2) coverage,
 (select count(*) from ll120.partner_upi_proposals) supplied,
 (select count(*) from ll120.rotation_versions v where not v.pilot and not v.ownership_checked
   and not exists(select from ll120.rotation_approvals a where a.version=v.version)) pending_rotation,
 (select count(*) from ll120.checkout_orders) customer_orders,
 (select trim(prosrc)='select false' from pg_proc where oid='ll120.pilot_permitted()'::regprocedure) real_payments_locked""")[0]
assert result['localities']==4 and result['coverage']=='approved' and result['real_payments_locked']
print('PASS staging pilot and payment guard',result,flush=True)
