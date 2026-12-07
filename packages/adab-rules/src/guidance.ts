import type { SoftRejectReason } from "./types.js";

const SOFT_REJECT_GUIDANCE: Record<SoftRejectReason, string> = {
  TOO_SHORT:
    "Please share a few more words (at least 10 characters) so others can hold your supplication in heart. Nothing was saved.",
  TOO_LONG:
    "Please keep your supplication concise (180 characters or fewer) so it stays clear on the Night Watch card. Nothing was saved.",
  CONTAINS_LINK_OR_HANDLE:
    "For everyone's safety and quiet focus, links and social handles aren't permitted. Please remove them and try again — nothing was saved.",
  CONTAINS_PII:
    "To protect your privacy, please remove phone numbers, email addresses, or financial details before sharing. Nothing was saved.",
  COMMERCIAL_OR_SPAM:
    "This looks like promotional text, all-caps shouting, or repeated characters. Please rephrase gently in a calm voice — nothing was saved.",
  PROFANITY_OR_ABUSE:
    "Please keep this space gentle and free of harsh or abusive words. You are welcome to rephrase softly — nothing was saved.",
};

export function getSoftRejectGuidance(reason: SoftRejectReason): string {
  return SOFT_REJECT_GUIDANCE[reason];
}
