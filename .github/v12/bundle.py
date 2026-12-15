"""Assemble a fresh namespace without replaying or altering earlier schemas."""
import json
from pathlib import Path
import re
import runpy
import sys

def render(gateway_digest: str):
    if not re.fullmatch('[0-9a-f]{64}', gateway_digest):
        raise ValueError('Expected a SHA-256 digest')
    body = runpy.run_path('.github/v111/bundle111.py')['render']()
    body = re.sub(r'create or replace function ll\.register\(\)[\s\S]*?end\$\$;\n', '', body, count=1)
    body = body.split('-- Only opaque, recipient-encrypted CMS envelopes.')[0]
    body = body.replace('ll111', 'll120').replace('longliv111-', 'longliv120-').replace('acceptance111', 'pilot120')
    body = re.sub(r"gateway_keys\(digest\) values\('[0-9a-f]+'\)", f"gateway_keys(digest) values('{gateway_digest}')", body)
    for name in ('action', 'read'):
        body = body.replace(f'public.ll120_{name}', f'll120.legacy_{name}')
        body = re.sub(rf'grant execute on function ll120.legacy_{name}[^;]+;', '', body)
    root = Path('connected/v12')
    coverage = re.sub(r'(?m)^(?:begin|commit);$', '', (root/'draft.sql').read_text()).replace('ll111.', 'll120.')
    return body + '\n' + coverage + '\n' + (root/'operations.sql').read_text()

if __name__ == '__main__':
    print(render(sys.argv[1]))
