import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validStep} from "../web/app/api/totp.ts";
import {skills} from "../web/app/skills.ts";
const terms=JSON.parse(readFileSync(new URL("../web/app/locale/pa.json",import.meta.url)));
test('RFC 6238 SHA-1 six digit truncation, skew and format',()=>{
 const fixture='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
 assert.equal(validStep(fixture,'287082',59000),1);
 assert.equal(validStep(fixture,'287082',60000),1);
 assert.equal(validStep(fixture,'287082',90000),null);
 assert.equal(validStep(fixture,'94287082',59000),null);
 assert.equal(validStep('', '000000',59000),null);
});
test("All 35 skill names and guidance, alerts and core booking statuses have Punjabi text",()=>{
 const expected=[...skills.flatMap(([name,,description])=>[name,description]),'Requested','Accepted','Paid','Working','Review','Confirmed','Released','Rejected','Cancelled','Refunded','payout_signal','sign_settlement','review_payment'];
 for(const name of expected)assert.match(terms[name.toLowerCase()],/[\u0a00-\u0a7f]/,name);
});
