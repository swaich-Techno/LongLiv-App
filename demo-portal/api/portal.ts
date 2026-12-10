import { isAuthorized, unauthorized } from './_auth.js';

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LongLiv protected simulation</title><style>
:root{font-family:Inter,system-ui,sans-serif;color:#17352f;background:#f3f7f3}body{max-width:760px;margin:0 auto;padding:48px 20px}main{background:white;border:1px solid #dbe7df;border-radius:20px;padding:32px;box-shadow:0 16px 40px #17352f12}h1{margin-top:0;color:#12483d}.badge{display:inline-block;background:#e8f5ee;color:#176047;border-radius:999px;padding:6px 10px;font-weight:700}label{display:block;margin:18px 0 6px;font-weight:650}input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #aebfb7;border-radius:10px;font:inherit}button{margin-top:20px;border:0;border-radius:10px;background:#176047;color:white;padding:12px 18px;font-weight:700;cursor:pointer}pre{white-space:pre-wrap;background:#102a25;color:#d8f6e8;padding:18px;border-radius:12px;min-height:72px}.note{color:#50655f}</style></head>
<body><main><span class="badge">Simulation only · v0.4.0</span><h1>Provider payout safety demo</h1><p class="note">No bank, card, or real beneficiary is contacted. The API accepts only synthetic beneficiary references beginning with <code>sim_</code>.</p>
<form id="demo"><label>Amount (paise)</label><input name="amount" type="number" min="1" value="100000" required><label>Synthetic beneficiary</label><input name="beneficiary" value="sim_beneficiary_provider_001" required><label>Idempotency key</label><input name="key" value="demo-payout-001" required><label><input name="approved" type="checkbox" style="width:auto" checked> Distinct checker approved this request</label><button>Run simulation</button></form><h2>Result</h2><pre id="result">Ready.</pre></main>
<script>document.querySelector('#demo').addEventListener('submit',async(e)=>{e.preventDefault();const f=new FormData(e.target);const out=document.querySelector('#result');out.textContent='Working…';const r=await fetch('/api/simulate-payout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({amountPaise:Number(f.get('amount')),beneficiaryReference:f.get('beneficiary'),idempotencyKey:f.get('key'),approvedByDistinctChecker:f.get('approved')==='on'})});out.textContent=JSON.stringify(await r.json(),null,2)});</script></body></html>`;

export default function GET(request: Request): Response {
  if (!isAuthorized(request)) return unauthorized();
  if (request.method !== 'GET') return new Response('Method not allowed',{status:405,headers:{Allow:'GET'}});
  return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
}
