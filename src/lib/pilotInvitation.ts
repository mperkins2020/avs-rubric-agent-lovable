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