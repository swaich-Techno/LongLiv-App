# Code guide

Start with these folders:

- `core/common`: the rules of the business.
- `app-public`: what clients and providers see.
- `app-management`: what operators and partners see.
- `supabase`: database structure, permissions, and test fixtures.
- `backend`: provider-neutral booking and payment code.
- `demo-portal`: protected browser demonstration.
- `ai-skills`: versioned LIVA and ATLAS contracts.

For a literal, child-friendly explanation of every hand-written code and configuration line, read `docs/LINE_BY_LINE.md`. Regenerate it after a code change with `python scripts/generate_line_guide.py`.
