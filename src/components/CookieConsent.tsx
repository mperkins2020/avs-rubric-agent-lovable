import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isGpcEnabled, onConsentChange, readConsent, writeConsent } from "@/lib/analyticsConsent";

export const CANONICAL_PRIVACY_URL = "https://www.valuetempo.com/privacy";
const OPEN_SETTINGS_EVENT = "vt:open-cookie-settings";

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}

/** Permanent "Cookie settings" link for footers, auth, not-found and error screens. */
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <Button type="button" variant="link" onClick={openCookieSettings} className={`h-auto p-0 text-inherit font-normal ${className ?? "underline hover:text-foreground"}`}>
      Cookie settings
    </Button>
  );
}

export const CookieConsent = () => {
  const [visible, setVisible] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [analyticsOn, setAnalyticsOn] = useState(false);
  const gpc = isGpcEnabled();

  useEffect(() => {
    // Legacy localStorage answer is never upgraded to acceptance.
    try {
      localStorage.removeItem("cookie_consent");
    } catch {
      // ignore
    }
    setVisible(readConsent() === null);
    const unsubscribe = onConsentChange((granted) => {
      setVisible(readConsent() === null);
      setAnalyticsOn(granted);
    });
    const open = () => {
      setAnalyticsOn(!isGpcEnabled() && readConsent() === "accepted");
      setSettingsOpen(true);
    };
    window.addEventListener(OPEN_SETTINGS_EVENT, open);
    return () => {
      unsubscribe();
      window.removeEventListener(OPEN_SETTINGS_EVENT, open);
    };
  }, []);

  const decide = (granted: boolean) => {
    writeConsent(granted && !isGpcEnabled() ? "accepted" : "dismissed");
    setVisible(false);
  };

  const saveSettings = () => {
    writeConsent(analyticsOn && !isGpcEnabled() ? "accepted" : "dismissed");
    setSettingsOpen(false);
    setVisible(false);
  };

  return (
    <>
      {visible && !settingsOpen && (
        <div
          role="dialog"
          aria-live="polite"
          aria-label="Cookie consent"
          className="fixed bottom-4 left-4 right-4 z-[100] md:left-auto md:right-6 md:bottom-6 md:max-w-md"
        >
          <div className="rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-1">We use cookies</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We use cookies to analyze traffic and improve your experience. You can accept
              analytics cookies or continue with only what's required.{" "}
              <a href={CANONICAL_PRIVACY_URL} className="underline hover:text-foreground">
                Learn more
              </a>
              .
            </p>
            {gpc && (
              <p className="mt-2 text-xs text-muted-foreground">
                Your browser's privacy signal is enabled, so optional analytics stays off.
              </p>
            )}
            <div className="mt-4 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
              <Button variant="ghost" size="sm" onClick={openCookieSettings}>
                Cookie settings
              </Button>
              <Button variant="outline" size="sm" onClick={() => decide(false)}>
                Decline
              </Button>
              {!gpc && (
                <Button variant="outline" size="sm" onClick={() => decide(true)}>
                  Accept
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="z-[110] w-[calc(100%-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg bg-card sm:max-w-md data-[state=open]:animate-none">
          <DialogHeader>
            <DialogTitle>Cookie settings</DialogTitle>
            <DialogDescription>
              Choose which optional cookies we may use. Your choice applies to ValueTempo's website and
              application.{" "}
              <a href={CANONICAL_PRIVACY_URL} className="underline hover:text-foreground">
                Privacy Policy
              </a>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Necessary</p>
                <p className="text-xs text-muted-foreground">Always on for hosting, sign-in and security.</p>
              </div>
              <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">Always on</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <label htmlFor="vt-analytics-switch" className="text-sm font-medium">
                  Analytics
                </label>
                <p className="text-xs text-muted-foreground">
                  Provided by Google Analytics. Measures visits and product actions, including the public
                  website hostname evaluated.
                </p>
                {gpc && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your browser's privacy signal is enabled, so optional analytics stays off.
                  </p>
                )}
              </div>
              <Switch
                id="vt-analytics-switch"
                aria-label="Analytics"
                checked={!gpc && analyticsOn}
                disabled={gpc}
                onCheckedChange={setAnalyticsOn}
              />
            </div>
          </div>
          <DialogFooter>
            <Button size="sm" onClick={saveSettings}>
              Save choices
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CookieConsent;
