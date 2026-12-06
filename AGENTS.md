# Frontend analytics rules

- Keep GA4 loading and all sends in `src/utils/analytics.ts`; a single owner prevents duplicate configuration and enforces consent, host, route and payload gates.
- Keep `GA4_CUTOVER_APPROVED` false until separate production authorization confirms shared Enhanced Measurement/linker configuration, privacy wording and native acceptance gates; unpublished implementation must not activate unsafe measurement.
- Treat `vt_consent` as the only shared choice and synchronize Google Consent Mode independently of GA4 loading; native Visitor monitoring also reads these signals.
- Drop product events before consent or tag readiness instead of retaining them; only the currently visible eligible page may be measured when the tag becomes ready.
- Keep diagnostic analytics context in memory and consume it once without altering scanner, scoring, stored reports or protected files; cache freshness cannot be inferred from navigation state.