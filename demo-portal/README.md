# Protected Vercel demo portal

This dependency-free Node.js Vercel Functions demo is stateless and uses only
`SimulationPaymentProvider`.

Configure `DEMO_ACCESS_TOKEN` in Vercel; never commit it. Open `/` and use Basic
username `demo` with the token as the password, or send `Authorization: Bearer
<token>`. Protected routes fail closed when the variable is absent. `/health` is
public and returns non-sensitive liveness metadata only.

This is not a production payment processor. A future real provider adapter must
consume only database-approved frozen payout records and preserve idempotency.

