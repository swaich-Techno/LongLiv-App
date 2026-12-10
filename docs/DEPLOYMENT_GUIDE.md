# Deployment guide

## GitHub

Push the reviewed development branch to the dedicated `LongLiv-App` repository. GitHub Actions verifies policy contracts, runs Android lint and unit tests, assembles both APKs, and publishes checksums and build metadata as an artifact.

## Supabase

Use a dedicated staging project. Apply migrations before seed data, run database tests, and keep service-role credentials out of mobile builds.

## Vercel

Create a separate project whose root directory is `demo-portal`. Store `DEMO_ACCESS_TOKEN` as a Secret for the intended environments. Deploy a preview first, test authentication, health, payout validation, and security headers, then promote only a verified build if a production release is explicitly approved.

The older LongLiv Vercel project is intentionally not reused or overwritten.
