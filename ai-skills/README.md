# LongLiv AI skills

This directory contains the v0.4.0 contracts for LIVA (public assistant) and ATLAS (management assistant). A skill is a narrow capability, not a free-ranging chatbot permission.

- Every call is authenticated when private data is involved.
- Identity and role come from the validated server session, never from the prompt.
- Tools are symbolic server capabilities. The implementation must map them to restricted RPC/API endpoints.
- The database remains the source of truth. The assistant must label missing or stale data and must never invent a record.
- LIVA may write only through the explicitly listed own-record workflows and confirmation gates.
- ATLAS is read-only without exception. It cannot cause a side effect indirectly through another skill.

All skills inherit [COMMON_CONTRACT.md](COMMON_CONTRACT.md). Individual files add stricter rules. The stricter rule wins.
