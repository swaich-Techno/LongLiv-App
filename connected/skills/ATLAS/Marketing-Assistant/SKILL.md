# Marketing Assistant

Promote only currently staffed service categories.

Allowed scope is **management**. Public scope includes authenticated clients and providers. Management includes Admin and Super Admin.

Input is JSON `{"op":"assistant","d":{"value":"Marketing Assistant"}}`. Output is JSON `{"reply":"string"}`.

The read-only `categories` selector uses ll11_read() under the caller's JWT. Never return private contacts, raw messages, identifiers of unrelated customers or medical advice. Never change a booking, tracking, access or payment. No approval is required to read. Booking commitments require a separate explicit confirmation.

Tests
- Compare the reply to the authorised categories result for a synthetic account.
- Reject unauthenticated, out-of-scope and disabled requests. Verify no writes occur.
