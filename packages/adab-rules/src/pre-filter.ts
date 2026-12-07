import { getSoftRejectGuidance } from "./guidance.js";
import { normalizeDuaText } from "./normalize.js";
import {
  matchesCommercialOrSpam,
  matchesContactPii,
  matchesCrisisIntent,
  matchesLinkOrHandle,
  matchesProfanityOrAbuse,
} from "./patterns.js";
import {
  DUA_MAX_LENGTH,
  DUA_MIN_LENGTH,
  type PreFilterOutcome,
  type SoftRejectReason,
} from "./types.js";

function softReject(reasonCode: SoftRejectReason): PreFilterOutcome {
  return {
    kind: "soft_reject",
    reasonCode,
    guidance: getSoftRejectGuidance(reasonCode),
  };
}

/**
 * Deterministic Layer 1 pre-filter for dua submissions.
 * Evaluates rules in strict safety-first priority:
 * 1. Crisis intercept (before length, PII, links, spam, or profanity)
 * 2. Length bounds (< 10 or > 180)
 * 3. Contact PII (emails, phones, 8+ digit runs, IBAN, crypto wallets)
 * 4. Links & social @handles
 * 5. Commercial spam, repeated character flooding, and ALL-CAPS shouting
 * 6. Severe profanity or abuse
 */
export function preFilterDua(raw: string): PreFilterOutcome {
  const normalizedText = normalizeDuaText(raw);

  if (matchesCrisisIntent(normalizedText)) {
    return {
      kind: "crisis_intercept",
      reasonCode: "CRISIS_KEYWORD_MATCH",
    };
  }

  if (normalizedText.length < DUA_MIN_LENGTH) {
    return softReject("TOO_SHORT");
  }

  if (normalizedText.length > DUA_MAX_LENGTH) {
    return softReject("TOO_LONG");
  }

  if (matchesContactPii(normalizedText)) {
    return softReject("CONTAINS_PII");
  }

  if (matchesLinkOrHandle(normalizedText)) {
    return softReject("CONTAINS_LINK_OR_HANDLE");
  }

  if (matchesCommercialOrSpam(normalizedText)) {
    return softReject("COMMERCIAL_OR_SPAM");
  }

  if (matchesProfanityOrAbuse(normalizedText)) {
    return softReject("PROFANITY_OR_ABUSE");
  }

  return {
    kind: "pass",
    normalizedText,
  };
}

export function assertNeverOutcome(outcome: never): never {
  throw new Error(`Unhandled PreFilterOutcome: ${JSON.stringify(outcome)}`);
}
