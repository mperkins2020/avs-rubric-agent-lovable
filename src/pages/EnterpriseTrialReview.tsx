import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import ValueTempoLogo from "@/assets/ValueTempo_Logo_main.png";
import { ResourcesDropdown } from "@/components/ResourcesDropdown";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { CookieSettingsLink } from "@/components/CookieConsent";
import { StayInTouch } from "@/components/enterprise-trial-review/StayInTouch";
import worksheet from "@/components/enterprise-trial-review/worksheet.html?raw";
import { mountWorksheet } from "@/components/enterprise-trial-review/worksheetController";
import "@/components/enterprise-trial-review/guide.css";

export default function EnterpriseTrialReview() {
  const worksheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (worksheetRef.current) return mountWorksheet(worksheetRef.current);
  }, []);

  return (
    <div className="enterprise-trial-guide min-h-screen bg-background">
      <SEOHead
        title="Where should you invest to improve enterprise trial conversion? | ValueTempo"
        description="Bring one enterprise trial, check four assumptions and see what could change your next move. Save a private decision brief."
        canonicalUrl="https://app.valuetempo.com/guides/enterprise-trial-review"
        type="website"
      />
      <header className="guide-header sticky top-0 z-30 border-b border-border bg-white/75 backdrop-blur-md">
        <div className="container mx-auto flex h-[72px] items-center justify-between gap-3 px-5 md:px-10">
          <Link to="/" aria-label="ValueTempo home"><img src={ValueTempoLogo} alt="ValueTempo" className="h-8 w-auto" /></Link>
          <nav aria-label="Guide navigation" className="flex items-center gap-3 md:gap-6">
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">Pilot · v0.5.7</span>
            <div className="hidden md:block"><ResourcesDropdown /></div>
            <Button variant="outline" size="sm" asChild><Link to="/">AVS diagnostic</Link></Button>
          </nav>
        </div>
      </header>
      <main className="guide-content mx-auto max-w-[850px] px-5 pt-10 md:pt-16">
        {/* Reviewed static copy only. No user data is interpolated into HTML. */}
        <div ref={worksheetRef} className="pilot-worksheet" data-testid="pilot-worksheet" dangerouslySetInnerHTML={{ __html: worksheet }} />
        {/* Hosted signup form stays unrendered until verified-email storage is qualified. */}
        <StayInTouch />
      </main>
      <footer className="guide-footer mx-auto max-w-[850px] px-5 pb-48 pt-8 md:pb-36">
        <div className="flex flex-wrap justify-between gap-4 border-t border-border pt-6 text-sm text-muted-foreground">
          <p>For more information, contact us at <a className="text-primary underline" href="mailto:info@valuetempo.com">info@valuetempo.com</a>.</p>
          <div className="flex gap-4">
            <a className="underline" href="https://www.valuetempo.com/privacy">Privacy policy</a>
            <CookieSettingsLink className="underline" />
          </div>
        </div>
      </footer>
    </div>
  );
}