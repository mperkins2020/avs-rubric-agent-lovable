import { GUIDE_VERSION } from "./enterpriseTrialReview";

export type InvitationInput = { email: string; release: boolean; testing: boolean };

/** Only explicit independent invitation choices; never worksheet or marketing data. */
export function validateInvitation(input: InvitationInput) {
  const errors: { email?: string; preferences?: string } = {};
  const email = input.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (!input.release && !input.testing) errors.preferences = "Choose at least one invitation preference.";
  return {
    errors,
    payload: Object.keys(errors).length ? null : {
      email,
      release: input.release === true,
      testing: input.testing === true,
      guideVersion: GUIDE_VERSION,
    },
  };
}
export const STAY_IN_TOUCH_ADDRESS = "info@valuetempo.com";

/** Manual request the reader sends themselves: selected purposes only, never worksheet, feedback or identifiers. */
export function stayInTouchDraft(choice: { release: boolean; testing: boolean }) {
  const requests = [
    choice.release && "Please notify me when v1 of the Enterprise Trial Review is available.",
    choice.testing && "I’m interested in testing future versions of the Enterprise Trial Review.",
  ].filter(Boolean) as string[];
  if (!requests.length) return null;
  const subject = "Enterprise Trial Review: stay in touch";
  const body = ["Hello,", ...requests, "Thank you."].join("\n\n");
  return { subject, body, href: `mailto:${STAY_IN_TOUCH_ADDRESS}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}
