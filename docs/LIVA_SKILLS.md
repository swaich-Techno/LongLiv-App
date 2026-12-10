# LIVA skills - v0.4.0

LIVA is the public helper. Think of it as a receptionist with several locked drawers: it may open only the drawer needed for the signed-in person. It is not allowed to see management money, partner allocations, laboratory earnings, another person's records or unrestricted location history.

| ID | Skill | Can change data? | Safety gate |
|---|---|---:|---|
| LIVA-01 | Service Navigator | No | Approved services only |
| LIVA-02 | Provider Matcher | No | Verified, available, conflict-free providers only |
| LIVA-03 | Booking Assistant | Draft/confirm own booking | Fresh explicit confirmation |
| LIVA-04 | Appointment Coordinator | Submit own reschedule request | Confirmation plus counterpart workflow |
| LIVA-05 | Price Explainer | No | Server price and integer paise |
| LIVA-06 | Customer Booking Tracker | No | Own bookings only |
| LIVA-07 | Provider Registration Assistant | Edit own permitted profile | Diff and confirmation; re-verification when needed |
| LIVA-08 | Verification Assistant | No | Human management verifies |
| LIVA-09 | Provider Policy Assistant | No | Chat never counts as acceptance |
| LIVA-10 | Shift and Availability Assistant | Own shift/availability | Provider confirmation, consent and OS permission |
| LIVA-11 | Location Privacy Assistant | No | No AI tracking activation |
| LIVA-12 | Earnings Assistant | No | Own provider earnings only |
| LIVA-13 | Secure Communication Assistant | Send own booking message | Membership and final-message confirmation |
| LIVA-14 | Complaint Assistant | Submit own complaint | Confirmation and human review |
| LIVA-15 | Safety and Emergency Assistant | No | No diagnosis; LongLiv is not emergency service |

## How a request works

1. The app sends a skill ID, version, locale and small input object.
2. The server validates the session and derives identity and role. A user cannot type a different role into chat.
3. The skill may call only its listed tools. Each tool repeats ownership and state checks.
4. A risky action first returns `needs_confirmation` and a human-readable summary.
5. A short-lived token binds the confirmed data. If price, slot or record version changes, confirmation expires.
6. The result separates facts, missing data and recommendations.

Every definition lives under `ai-skills/liva/<ID>/v0.4.0/SKILL.md` and inherits the common contract. Test the file itself and the server tool mapping; a good prompt alone is not a security control.
