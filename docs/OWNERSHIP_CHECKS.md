# Ownership checks

Ownership is checked in two places: database policies restrict rows, and security-definer RPCs re-check the acting user before sensitive mutations.

A caller cannot claim another client's booking, view an unrelated provider shift, or approve a payout they created. Role labels supplied by a client are not trusted; authoritative roles come from the authenticated database identity.
