// Negative and positive checks for the dedicated synthetic cohort. Never print secrets.
import { readFileSync } from "node:fs";
import {createHmac} from "node:crypto";
import assert from "node:assert/strict";
const users=JSON.parse(readFileSync(process.env.PRIVATE_DIR+"/users.json"));
const key=JSON.parse(readFileSync(process.env.FACTORS)).super;
const raw=[...key].map(c=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5,"0")).join("");
const buffer=Buffer.alloc(8);
buffer.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
const h=createHmac("sha1",Buffer.from(raw.match(/.{8}/g).map(b=>parseInt(b,2)))).update(buffer).digest();
const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,"0");
const api=async(op,d={},token="",management=true)=>fetch("https://longliv-assist-v111.vercel.app/api",{
 method:"POST",redirect:"error",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
 body:JSON.stringify({op,d,native:true,management})});
assert.equal((await api("login",users.super)).status,401);
console.log("PASS partner password alone denied");
const login=await api("login",{...users.super,otp});
assert.equal(login.status,200);
const {token}=await login.json();
assert(token);
assert.equal((await api("login",{...users.super,otp})).status,401);
console.log("PASS approved partner session, second use of code rejected");
assert.equal((await api("read",{},token,false)).status,403);
assert.equal((await api("read",{},token)).status,200);
console.log("PASS separated management and public requests");
assert.equal((await api("revoke",{},token)).status,200);
assert([401,403].includes((await api("read",{},token)).status));
console.log("PASS revocation of application sessions");
const password=await fetch("https://pwlusueiytnuvzmkfimt.supabase.co/auth/v1/token?grant_type=password",{
  method:"POST",redirect:"error",headers:{"Content-Type":"application/json",apikey:process.env.SUPABASE_ANON_KEY},
  body:JSON.stringify(users.admin)});
assert.equal(password.status,200);
console.log("LIMITATION independent Auth password grant still available");
const direct=(await password.json()).access_token;
const headers={"Content-Type":"application/json",apikey:process.env.SUPABASE_ANON_KEY,Authorization:"Bearer "+direct};
try{
 assert.equal((await api("read",{},direct)).status,403);
 const denied=await fetch("https://pwlusueiytnuvzmkfimt.supabase.co/rest/v1/rpc/ll111_read",{method:"POST",headers,body:"{}"});
 assert.equal((await denied.json()).message,"Verify your email, session and access");
 console.log("PASS direct password grant denied at management API and database");
}finally{
 assert((await fetch("https://pwlusueiytnuvzmkfimt.supabase.co/auth/v1/logout?scope=local",{method:"POST",headers})).ok);
}
