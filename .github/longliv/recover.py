"""Read-only validation of a provisioned installation. Never seed or reassign users."""
import hashlib
from pathlib import Path
from inspect_staging import inspect, sql

ROLES = """select r.role,count(*) n from ll.user_roles r join auth.users u
 on r.id=u.id where u.email_confirmed_at is not null group by r.role"""

def require(ok, message):
    if not ok:
        raise SystemExit('STAGE check failed: '+message)

def verify():
    info=inspect()
    require(info['ll_exists'] and info['has_history'] and info['realtime'], 'installation')
    history=sql("""select count(*) filter(where name='longliv_staging_v1') base,
      count(*) filter(where name='longliv_demo_seats') seats from supabase_migrations.schema_migrations""")[0]
    print('STAGE recorded migrations',history,flush=True)
    require(history=={'base':1,'seats':1},'unexpected migration history')
    baseline={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in Path('connected/db').glob('00[1-8]_*.sql')}
    recorded={row['filename']:row['sha256'] for row in sql('select filename,sha256 from ll.migrations')}
    require(len(baseline)==8 and baseline.items()<=recorded.items(),'migration drift')
    report=sql("""select count(*) as tables, count(*) filter(where rowsecurity) as secured,
     (select count(*) from cron.job where jobname='longliv-staging-expire' and active) expiry_jobs,
     (select count(*) from ll.bookings) bookings,
     (select count(*) from ll.payments) payments,
     (select count(*) from ll.payouts) payouts,
     (select count(*) from ll.provider_shifts where ended is null) active_shifts,
     (select count(*) from information_schema.columns where column_name='role' and
        (table_schema,table_name) in (('ll','user_roles'),('auth','users'))) role_columns
     from pg_tables where schemaname='ll' or (schemaname='public' and tablename='ll_notifications')""")[0]
    print('STAGE installation',report,flush=True)
    require(report['tables']==report['secured']>=38 and report['expiry_jobs']==1,'RLS or expiry')
    counts={row['role']:row['n'] for row in sql(ROLES)}
    print('STAGE confirmed role totals',counts,flush=True)
    # Match both role and partner to the original immutable Auth identities.
    matches=sql("""select split_part(u.email,'-',2) as kind, r.role, r.partner, u.id::text as id
      from auth.users u join ll.user_roles r on r.id=u.id join ll.profiles p on p.id=u.id
      where u.email ~ '^demo-(admin|super|client|provider|outsider)-[0-9a-f]{14}@longliv[.]test$'
      and p.active and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()""")
    expected={'client':('client',None),'provider':('provider',None),'outsider':('client',None),
      'admin':('admin','Gurpreet Singh Benipal'),'super':('super','Harkirat Singh')}
    require(len(matches)==5 and {r['kind']:(r['role'],r['partner']) for r in matches}==expected,'demo seat mismatch')
    digest=hashlib.sha256('|'.join(sorted(r['id'] for r in matches)).encode()).hexdigest()
    require(digest=='b3c24213f4b66a870026986e95e1a11ea7740cfdae583ca625cd5aa477c8a31f','synthetic identity mismatch')
    print('STAGE PASS all five original identities, both assigned seats, eight migration checksums',flush=True)
    upgrade=Path('connected/db/009_gateway_sessions.sql')
    if upgrade.name in recorded:
        require(recorded[upgrade.name]==hashlib.sha256(upgrade.read_bytes()).hexdigest(),'session checksum drift')
        print('STAGE session migration checksum verified')
    checks=sql("""select
       (select count(*) from ll.agreement_acceptances) agreements,
       (select count(*) from ll.providers where verified) verified_providers,
       (select count(*) from ll.provider_locations) locations,
       (select count(*) from ll.financial_approvals a join ll.payout_requests f on f.id=a.request where f.maker=a.checker) self_approvals,
       (select count(*) from ll.reconciliation_records where actual<>expected) discrepancies,
       (select count(*) from ll.bookings b join ll.payments p on p.booking=b.id
          join ll.payouts t on t.booking=b.id join ll.commission_ledger l on l.booking=b.id
          join ll.financial_approvals a on a.request=t.request join ll.payout_requests f on f.id=a.request
          where b.status='Released' and b.fee=100000 and p.amount=120000 and t.amount=100000
          and l.gross=20000 and l.harkirat=10000 and l.gurpreet=10000 and a.checker<>f.maker) reconciled_demo
       """)[0]
    print('STAGE operational checks',checks,flush=True)
    require(checks['self_approvals']==0 and checks['discrepancies']==0,'financial discrepancy')
    return recorded

if __name__=='__main__':
    verify()
