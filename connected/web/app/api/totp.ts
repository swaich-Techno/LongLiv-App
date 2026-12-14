import { createHmac, timingSafeEqual } from "node:crypto";

// RFC 6238. Seeds are 160-bit base32 strings in sensitive server environment variables.
export function validStep(secret: string, code: string, now = Date.now()) {
  if (!/^[A-Z2-7]{32}$/.test(secret) || !/^[0-9]{6}$/.test(code)) return null;
  const bits = [...secret]
    .map((c) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(c)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((v) => parseInt(v, 2)));
  const current = Math.floor(now / 30000);
  let match: number | null = null;
  for (const step of [current - 1, current, current + 1]) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const h = createHmac("sha1", key).update(counter).digest();
    const expected = ((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1000000)
      .toString()
      .padStart(6, "0");
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(code))) match = step;
  }
  return match;
}
