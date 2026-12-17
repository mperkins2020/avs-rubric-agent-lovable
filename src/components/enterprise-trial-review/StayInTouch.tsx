import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { STAY_IN_TOUCH_ADDRESS, stayInTouchDraft } from "@/lib/pilotInvitation";

/** Manual invitation: opens the reader’s own email draft. Stores and sends nothing.
 * The draft opens outside this tab so unsaved worksheet entries are never unloaded. */
export function StayInTouch() {
  const [release, setRelease] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);
  const draft = stayInTouchDraft({ release, testing });
  const pick = (set: (v: boolean) => void) => (v: boolean | "indeterminate") => { set(v === true); setCopied(false); };

  return (
    <details className="pilot-invitation glass-card mt-6 p-6 md:p-8">
      <summary className="cursor-pointer text-xl font-semibold">Stay in touch</summary>
      <p className="mt-3 text-muted-foreground">Optional. The guide and every download work the same if you skip this.</p>
      <div className="mt-5 space-y-3" role="group" aria-label="Stay in touch choices">
        <div className="flex items-start gap-3"><Checkbox id="touch-release" checked={release} onCheckedChange={pick(setRelease)} /><Label htmlFor="touch-release" className="leading-5">Notify me when v1 is available.</Label></div>
        <div className="flex items-start gap-3"><Checkbox id="touch-testing" checked={testing} onCheckedChange={pick(setTesting)} /><Label htmlFor="touch-testing" className="leading-5">I’m interested in testing future versions.</Label></div>
      </div>
      {draft && (
        <div className="mt-5 space-y-3">
          <Button asChild><a href={draft.href} target="_blank" rel="noopener noreferrer">Open email draft</a></Button>
          <p className="text-sm text-muted-foreground">If no mail app opens, copy this wording and send it to {STAY_IN_TOUCH_ADDRESS}.</p>
          <pre data-testid="touch-wording" className="whitespace-pre-wrap font-sans rounded-lg border border-border bg-muted p-3 text-sm">{draft.body}</pre>
          <Button type="button" variant="outline" size="sm" onClick={() => navigator.clipboard?.writeText(draft.body).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Wording copied" : "Copy wording"}</Button>
        </div>
      )}
      <p className="mt-5 text-sm text-muted-foreground">Send the draft from the address you’d like me to use. You can also reply to my Substack letter with your choices. I’ll only receive your request when you send it. To withdraw later, reply to any message from me.</p>
    </details>
  );
}
