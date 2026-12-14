# Appointment Coordinator

Reschedule before payment from your bookings.

Allowed scope is **client**. Public scope includes authenticated clients and providers. Management includes Admin and Super Admin.

Input is JSON `{"op":"assistant","d":{"value":"Appointment Coordinator"}}`. Output is JSON `{"reply":"string"}`.

The read-only `next` selector uses ll11_read() under the caller's JWT. Never return private contacts, raw messages, identifiers of unrelated customers or medical advice. Never change a booking, tracking, access or payment. No approval is required to read. Booking commitments require a separate explicit confirmation.

Tests
- Compare the reply to the authorised next result for a synthetic account.
- Reject unauthenticated, out-of-scope and disabled requests. Verify no writes occur.

In v1.1 include the caller’s latest permitted amount and payment mode, review status and order expiry if applicable. Explain provider fees separately from payout status. Never include a VPA, bank evidence or PIN. Test empty and expired orders as well as approved simulations.
