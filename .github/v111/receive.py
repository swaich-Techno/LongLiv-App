"""Only the approved, disposable runner has the decryption key. No secret output."""
from inspect_staging import sql
import os,base64,json,subprocess,time
from pathlib import Path
run=int(os.environ['GITHUB_RUN_ID'])
for _ in range(60):
    rows=sql(f"select sealed from ll111.ci_envelopes where run_id={run} and expires>now()")
    if rows:break
    time.sleep(12)
if not rows:raise SystemExit("No one-time device envelope supplied")
msg=subprocess.run(['openssl','cms','-decrypt','-binary','-inform','DER','-inkey','/dev/shm/ll-key','-recip','/dev/shm/ll-public.pem'],
    input=base64.b64decode(rows[0]['sealed']),capture_output=True,check=True).stdout
obj=json.loads(msg)
assert obj['run']==run and obj['sha']==os.environ['GITHUB_SHA']
Path('/dev/shm/ll-device').write_bytes(msg)
Path('/dev/shm/ll-key').unlink()
print('PASS ephemeral device handover')
