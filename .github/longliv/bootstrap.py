"""Single-use bootstrap, or resume before account creation after a verified install."""
from inspect_staging import api, inspect, sql
from migration import query, hashes, gateway_digest

info = inspect()
if not info['realtime'] or info['users'] or info['files']:
    raise SystemExit('STAGE requires empty demo identities and storage, plus Realtime')
flags = api('/readonly')
if flags['enabled'] or flags['override_enabled']:
    raise SystemExit('STAGE permanent writes unavailable')
config = api('/config/auth')
origin = 'https://longliv-connected-v1.vercel.app'
if config['site_url'].rstrip('/') not in ('http://localhost:3000', origin):
    raise SystemExit('STAGE unexpected redirect configuration')
if config.get('hook_password_verification_attempt_enabled') and config.get('hook_password_verification_attempt_uri') != 'pg-functions://postgres/public/ll_password_check':
    raise SystemExit('STAGE unexpected Auth hook')
if info['ll_exists']:
    installed = {r['filename']: r['sha256'] for r in sql('select filename,sha256 from ll.migrations')}
    if installed != hashes or info['public_tables'] != 1 or info['auth_triggers'] != 1:
        raise SystemExit('STAGE different installation, review required')
    if not sql(f"select 1 from ll.gateway_keys where digest='{gateway_digest}'"):
        raise SystemExit('STAGE gateway differs')
    print('STAGE identical migrations found, skipping installation')
else:
    if any(info.get(k) for k in ('public_tables','auth_triggers','ll_functions','migrations')):
        raise SystemExit('STAGE existing database, review required')
    api('/database/migrations',{'name':'longliv_staging_v1','query':query})
    print('STAGE migrations committed',flush=True)
