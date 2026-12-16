# Frontend analytics rules

- Keep GA4 loading and all sends in `src/utils/analytics.ts`; a single owner prevents duplicate configuration and enforces consent, host, route and payload gates.
- Keep `GA4_CUTOVER_APPROVED` (in the shared consent module) false until separate production authorization confirms shared Enhanced Measurement/linker configuration, privacy wording and native acceptance gates; unpublished implementation must not activate unsafe measurement.
- Consent follows Fresh Consent Migration Contract v3: only `src/lib/analyticsConsent.ts` reads/writes `vt_consent`/`vt_consent_v`, owns the release lock and the document latch, and runs first via `src/lib/consentBootstrap.ts` in index.html; collection needs a `fresh` pair, so parser, transaction order and the shared vectors in `src/test/fixtures` must stay in step with the website.
- Remember observed collection eligibility before tag loading or event delivery so subsequent loss latches suppression; unchanged settings Save must never imply decline, which requires an explicit action.
- Drop product events before consent or tag readiness instead of retaining them; only the currently visible eligible page may be measured when the tag becomes ready.
- Keep diagnostic analytics context in memory and consume it once without altering scanner, scoring, stored reports or protected files; cache freshness cannot be inferred from navigation state.
- Keep the Enterprise Trial Review pilot in its own public route and scoped worksheet module; pure v0.5.7 rules receive only four selections, so notes and AVS logic remain isolated.
- Keep pilot invitation state outside the worksheet and disable submission until verified-email persistence is qualified; no simulated successes or general-marketing enrollment.
- Do not add the pilot to analytics route/event allowlists or unmask its text for replay; native route exclusion is a publication dependency, not permission to change live settings.