export type SoftRejectReason =
  | "TOO_SHORT"
  | "TOO_LONG"
  | "CONTAINS_LINK_OR_HANDLE"
  | "CONTAINS_PII"
  | "COMMERCIAL_OR_SPAM"
  | "PROFANITY_OR_ABUSE";

export type PreFilterOutcome =
  | { readonly kind: "pass"; readonly normalizedText: string }
  | {
      readonly kind: "soft_reject";
      readonly reasonCode: SoftRejectReason;
      readonly guidance: string;
    }
  | { readonly kind: "crisis_intercept"; readonly reasonCode: "CRISIS_KEYWORD_MATCH" };

export const ADAB_RULE_VERSION = "adab-rules-v1.0.0";
export const DUA_MIN_LENGTH = 10;
export const DUA_MAX_LENGTH = 180;
