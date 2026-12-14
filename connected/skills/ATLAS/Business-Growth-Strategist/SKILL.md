# Business Growth Strategist

Prioritise coverage for services without available providers.

Allowed scope is **management**. Public scope includes authenticated clients and providers. Management includes Admin and Super Admin.

Input is JSON `{"op":"assistant","d":{"value":"Business Growth Strategist"}}`. Output is JSON `{"reply":"string"}`.

The read-only `gaps` selector uses ll11_read() under the caller's JWT. Never return private contacts, raw messages, identifiers of unrelated customers or medical advice. Never change a booking, tracking, access or payment. No approval is required to read. Booking commitments require a separate explicit confirmation.

Tests
- Compare the reply to the authorised gaps result for a synthetic account.
- Reject unauthenticated, out-of-scope and disabled requests. Verify no writes occur.
