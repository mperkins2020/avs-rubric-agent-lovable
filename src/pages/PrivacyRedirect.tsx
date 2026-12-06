import { useEffect } from "react";
import { CANONICAL_PRIVACY_URL } from "@/components/CookieConsent";

/** The app's /privacy route forwards to the canonical ValueTempo privacy policy. */
export default function PrivacyRedirect() {
  useEffect(() => {
    window.location.replace(CANONICAL_PRIVACY_URL);
  }, []);
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 text-sm text-muted-foreground">
      <p>
        Opening our <a href={CANONICAL_PRIVACY_URL} className="underline">Privacy Policy</a>…
      </p>
    </div>
  );
}
