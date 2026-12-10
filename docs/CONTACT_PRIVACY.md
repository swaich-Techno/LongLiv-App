# Contact privacy

Clients and providers must not receive each other's raw phone numbers. Hiding a number on a screen is not enough; the API, database views, Realtime payloads, notifications, exports, maps and AI replies must omit it too.

## Storage

Keep necessary contact values in a restricted `private_contacts` area, separate from ordinary profiles. Ordinary workflows use public IDs such as `LL-C-00001` and `LL-P-00001`. Encrypt where appropriate and never put raw contact values in analytics or AI prompts.

## Normal display

- Client/provider: no other party's phone number.
- Management: masked value by default.
- Authorised support: a reveal endpoint may return a value only for a genuine support or safety need.

A reveal needs authenticated support scope, a written reason, target, timestamp and audit event. It must be rate-limited and must not appear in later AI history.

## Communication

Use a booking-linked conversation whose membership is checked by the server. Warn when a message appears to share a phone number, payment identifier or fee-avoidance arrangement. Use reasonable moderation and human review. Do not block emergency help, patient safety, lawful reporting or independently existing professional relationships.

## Tests

Try profile reads, booking reads, search, direct object IDs, Realtime subscriptions, notifications, exports, maps, LIVA, ATLAS and support reveal with every role. Scan all returned JSON recursively for raw seeded contact values. Verify that unauthorised reveal gives a non-disclosing error and that authorised reveal records actor, reason, target and time.
