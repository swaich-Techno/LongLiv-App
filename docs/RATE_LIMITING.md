# Rate limiting

Authentication failures are counted in bounded windows. The database helpers can refuse repeated login attempts without revealing whether an account exists. API gateways should additionally rate-limit by a privacy-preserving combination of route, account, and network signal.

Limits must be stricter for authentication, verification, payout, and AI-assistance endpoints. Successful authentication resets the relevant failure window. Operators should monitor unusual bursts and avoid storing raw network addresses longer than needed.
