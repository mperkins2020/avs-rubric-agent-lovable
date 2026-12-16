import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { validateInvitation } from "@/lib/pilotInvitation";

/** Deliberately disconnected until verified-email persistence is qualified. */
export function PilotInvitation() {
  const [email, setEmail] = useState("");
  const [release, setRelease] = useState(false);
  const [testing, setTesting] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; preferences?: string }>({});

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = validateInvitation({ email, release, testing });
    setErrors(result.errors);
    // No network call, temporary persistence, or success state in this preview.
  }

  return (
    <section className="pilot-invitation glass-card mt-6 p-6 md:p-8" aria-labelledby="pilot-invite-title">
      <h2 id="pilot-invite-title" className="text-xl font-semibold">Would you like to hear from me?</h2>
      <p className="mt-3 text-muted-foreground">Enter your email and choose either option or both.</p>
      <form className="mt-5 space-y-5" onSubmit={submit} noValidate aria-describedby="pilot-invite-availability pilot-invite-privacy">
        <div>
          <Label htmlFor="pilot-email">Email</Label>
          <Input id="pilot-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email ? "pilot-email-error" : undefined} className="mt-2 bg-background" />
          {errors.email && <p id="pilot-email-error" role="alert" className="mt-2 text-sm text-destructive">{errors.email}</p>}
        </div>
        <div className="space-y-3" role="group" aria-label="Invitation preferences" aria-describedby={errors.preferences ? "pilot-preferences-error" : undefined}>
          <div className="flex items-start gap-3"><Checkbox id="pilot-release" checked={release} onCheckedChange={v => setRelease(v === true)} /><Label htmlFor="pilot-release" className="leading-5">Notify me when v1 is available.</Label></div>
          <div className="flex items-start gap-3"><Checkbox id="pilot-testing" checked={testing} onCheckedChange={v => setTesting(v === true)} /><Label htmlFor="pilot-testing" className="leading-5">I’m interested in helping test future versions.</Label></div>
          {errors.preferences && <p id="pilot-preferences-error" role="alert" className="text-sm text-destructive">{errors.preferences}</p>}
        </div>
        <Button type="submit" disabled aria-describedby="pilot-invite-availability">Save my preferences</Button>
        <p id="pilot-invite-availability" role="status" className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">Email preferences are unavailable in this preview while secure storage and email verification are being confirmed. Nothing is submitted. You can still use the full guide and all downloads.</p>
        <p id="pilot-invite-privacy" className="text-sm text-muted-foreground">We’ll use your email for the invitations you select. Your decision brief and ratings stay on your device. To change your preferences, email <a className="text-primary underline" href="mailto:info@valuetempo.com">info@valuetempo.com</a>. <a className="text-primary underline" href="https://www.valuetempo.com/privacy">Privacy policy</a>.</p>
      </form>
    </section>
  );
}