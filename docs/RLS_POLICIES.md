# Row-level security policies

Row-level security is enabled and forced on application tables. Policies follow least privilege:

- clients can read and update only their own permitted records;
- providers can see assigned work while protecting client contact details;
- managers can perform operational work without partner-only finance powers;
- partners have explicit finance access, with maker-checker separation;
- anonymous access is denied unless a policy explicitly grants it.

Service-role credentials belong only in trusted server environments and must never be shipped in either Android app.
