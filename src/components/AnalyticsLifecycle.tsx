import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { hasAnalyticsConsent, onConsentChange } from "@/lib/analyticsConsent";
import {
  clearAnalyticsStorage,
  handleConsentGranted,
  handleConsentRevoked,
  hasMeasurementPermission,
  isEligibleEnvironment,
  syncRouteGate,
  trackPageView,
  trackVisit,
} from "@/utils/analytics";

/**
 * Router-aware analytics lifecycle: one sanitized page view per real
 * navigation to an eligible screen, never for state-only replacements, and
 * consent changes applied in this tab and from other tabs / the sibling site.
 */
export function AnalyticsLifecycle() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const lastPathRef = useRef<string | null>(null);

  useEffect(() => {
    // Analytics-only storage must not exist without valid consent.
    if (!hasAnalyticsConsent() || !isEligibleEnvironment()) clearAnalyticsStorage();
    return onConsentChange((granted) => {
      if (granted) {
        lastPathRef.current = window.location.pathname;
        handleConsentGranted();
      } else {
        handleConsentRevoked();
      }
    });
  }, []);

  useEffect(() => {
    syncRouteGate();
    const path = location.pathname;
    const stateOnly = navigationType === "REPLACE" && path === lastPathRef.current;
    if (stateOnly) return;
    lastPathRef.current = path;
    if (hasMeasurementPermission()) {
      trackPageView();
      trackVisit();
    }
  }, [location.key, location.pathname, navigationType]);

  return null;
}

export default AnalyticsLifecycle;
