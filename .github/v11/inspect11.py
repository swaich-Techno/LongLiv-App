from recover import verify, require
from inspect_staging import sql, api

def inventory():
    verify()
    old=sql("""select count(*) filter(where id='18d2c2b3-d09c-4007-9b70-25b425f11cfd' and status='Released') previous,
          (select count(*) from ll.lab_commissions) lab,
          (select count(*) from ll.provider_locations) gps,
          (select count(*) from ll.expenses) expenses,
          to_regnamespace('ll11') is not null installed from ll.bookings""")[0]
    print('STAGE prior scenario',old,flush=True)
    if old['installed']:
        print('STAGE v11 totals',sql("""select (select count(*) from ll11.user_roles) members,
          (select count(*) from ll11.providers) providers,
          (select count(*) from ll11.bookings) bookings,(select count(*) from ll11.payments) payments,
          (select count(*) from ll11.payouts) payouts,(select count(*) from ll11.lab_commissions) labs,
          (select count(*) from ll11.financial_journals) journals,
          count(*) as tables,count(*) filter(where rowsecurity) protected from pg_tables
          where schemaname='ll11' or (schemaname='public' and tablename='ll11_notifications')"""),flush=True)
    return old
if __name__=='__main__':
    inventory()
