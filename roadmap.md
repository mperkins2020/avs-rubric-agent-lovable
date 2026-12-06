# Roadmap

## December 6 frontend remediation
- [x] Implement consent, safe event ownership, canonical privacy links and preserve booking corrections without backend changes.
- [x] Run feasible regression and acceptance tests and deliver evidence (383 tests passed; intercepted browser flow passed).
- [x] Review the supplied Analytics & Consent Decision Record v1.1 against frontend implementation.
- [ ] Production gates: final wording/legacy acceptance, native settings and runtime integration, shared GA4 cutover, final exact production build/verification — require separate authorization.

## In progress
- [x] P0: investigate active-tag withdrawal requests with isolated synthetic tests; preserve strict AT-N5 and GA4 safety lock.
- [x] P1: verify deployed scoring provider/model/data, provider retention documentation, expired scan deletion, and scan_usage retention read-only.
- [x] Return concise P0/P1 evidence, unresolved questions, and production-only dependencies; no implementation, deployment, publication, or settings changes.
- [x] New key connected; scrape-website redeployed; live test scrape (example.com) completed 2026-10-30. Old `fc-` key probed 2026-10-30: still active (HTTP 200).

## Completed earlier
- [x] Oct 29 reports preserved (exports/avs_scans_2026-10-29.json + README)
- [x] Exposed Firecrawl key identified; remediation steps handed to user
- [x] New Firecrawl key saved via reconnect form; test scan completed successfully
