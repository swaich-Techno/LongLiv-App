# Location tracking

Location sharing is a visible, provider-controlled work feature. It is never covert and ATLAS cannot turn it on.

## Start rule

Tracking may start only when all are true:

1. the provider accepted the disclosed tracking policy;
2. the provider account and shift are authorised;
3. Android location permission is granted;
4. the provider explicitly starts the shift/tracking flow; and
5. a foreground service shows an ongoing notification and stop control.

Use approximate location where it is enough. Precise location needs a real operational reason. Do not request unrestricted background permission without separate approval and justification.

## Stop rule

Stop collection when the provider ends the shift, logs out, withdraws consent, disables sharing, loses permission, becomes ineligible or the session expires. The backend must reject late updates from an ended/expired session.

## Frequency and meaning

A starting policy is 30-60 seconds while travelling, 2-5 minutes while stationary/available, reduced frequency during service and no updates off duty. Android may delay updates, so never promise perfect live tracking. Mark an update stale after the configured threshold (initially five minutes). Availability is separate: a provider can set availability even when GPS is unavailable.

## Data and retention

Store provider ID, tracking session ID, coordinates, accuracy, device time, server receipt time, operational status and booking reference only when needed. Validate ranges and ownership. Development target: routinely delete detailed history after no more than seven days, except a documented lawful/safety dispute hold. Audit sensitive history reads.

## Test matrix

Test start, minimise, screen off, approximate/precise permission, denial, revocation, stop button, shift end, logout, consent withdrawal, expired session, stale network retry, forged provider ID, forged shift ID, off-duty update and ATLAS activation attempt. Distinguish emulator/mock GPS from physical-device evidence.
