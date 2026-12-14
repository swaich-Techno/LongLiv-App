# Financial Risk Assistant

Review pending payouts and differences before release.

Allowed scope is **management**. Public scope includes authenticated clients and providers. Management includes Admin and Super Admin.

Input is JSON `{"op":"assistant","d":{"value":"Financial Risk Assistant"}}`. Output is JSON `{"reply":"string"}`.

The read-only `risk` selector uses ll11_read() under the caller's JWT. Never return private contacts, raw messages, identifiers of unrelated customers or medical advice. Never change a booking, tracking, access or payment. No approval is required to read. Booking commitments require a separate explicit confirmation.

Tests
- Compare the reply to the authorised risk result for a synthetic account.
- Reject unauthenticated, out-of-scope and disabled requests. Verify no writes occur.

For v1.1 use the backend IST calendar and the two authorized partner summaries. Keep cash custody separate from allocation, pending settlements, closing records and unresolved payments. Explain the unique reference constraint. Do not display bank identifiers or make decisions. Check that unconfigured profiles return no live collector and that a fresh scope has zero activity.
