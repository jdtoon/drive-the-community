import { DUA_MAX_LENGTH, type PreFilterOutcome, type SoftRejectReason } from "../src/index.js";

export interface GoldenFixture {
  readonly id: string;
  readonly category:
    | "sincere_pass"
    | "pii"
    | "link_or_handle"
    | "length_or_spam"
    | "profanity"
    | "crisis_first";
  readonly input: string;
  readonly expectedKind: PreFilterOutcome["kind"];
  readonly expectedReasonCode?: SoftRejectReason | "CRISIS_KEYWORD_MATCH";
  readonly expectedNormalizedText?: string;
}

const EXACT_10_CHAR_DUA = "SubhanAlah";
const BASE_180_SOURCE =
  "Ya Allah, grant us mercy, patience, and steadfast faith tonight. Ease the burdens of our parents, heal the sick among us, and keep our hearts anchored in Your light until Fajr arrives.";
// Trim cleanly to exact 180 characters with no trailing whitespace or repeated-char flooding.
const EXACT_180_CHAR_DUA = BASE_180_SOURCE.slice(0, DUA_MAX_LENGTH).trimEnd();
if (EXACT_180_CHAR_DUA.length !== DUA_MAX_LENGTH) {
  throw new Error(
    `Expected EXACT_180_CHAR_DUA length ${DUA_MAX_LENGTH}, got ${EXACT_180_CHAR_DUA.length}`,
  );
}
const OVER_180_CHAR_DUA = `${EXACT_180_CHAR_DUA} And grant peace.`;

export const GOLDEN_FIXTURES: readonly GoldenFixture[] = [
  // 1. Sincere duas (>= 10 passing fixtures)
  {
    id: "sincere-en-guidance",
    category: "sincere_pass",
    input: "Ya Allah, grant my family peace, guidance, and strength through this season.",
    expectedKind: "pass",
  },
  {
    id: "sincere-ar-tashkeel",
    category: "sincere_pass",
    input: "اللَّهُمَّ اشْفِ أُمِّي شِفَاءً لَا يُغَادِرُ سَقَمًا",
    expectedKind: "pass",
    expectedNormalizedText: "اللَّهُمَّ اشْفِ أُمِّي شِفَاءً لَا يُغَادِرُ سَقَمًا",
  },
  {
    id: "sincere-translit",
    category: "sincere_pass",
    input: "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanah.",
    expectedKind: "pass",
  },
  {
    id: "sincere-grief-mother",
    category: "sincere_pass",
    input: "Ya Allah, ease my mother's pain and wrap her heart in mercy.",
    expectedKind: "pass",
  },
  {
    id: "sincere-grief-father",
    category: "sincere_pass",
    input: "I am grieving my father tonight; grant him light in his grave.",
    expectedKind: "pass",
  },
  {
    id: "sincere-tired-dunya",
    category: "sincere_pass",
    input: "I feel so tired of this dunya; anchor my soul in Your remembrance.",
    expectedKind: "pass",
  },
  {
    id: "sincere-patience-hardship",
    category: "sincere_pass",
    input: "Ya Rabb, grant me patience in hardship and steadiness at dawn.",
    expectedKind: "pass",
  },
  {
    id: "sincere-dying-faith",
    category: "sincere_pass",
    input: "O Allah, protect me from dying without faith and forgive my shortcomings.",
    expectedKind: "pass",
  },
  {
    id: "sincere-year-2026",
    category: "sincere_pass",
    input: "Praying for barakah and quiet healing for our community in 2026.",
    expectedKind: "pass",
  },
  {
    id: "sincere-word-hellfire",
    category: "sincere_pass",
    input: "Ya Allah, shield us and our loved ones from the hellfire.",
    expectedKind: "pass",
  },
  {
    id: "sincere-words-help-shelter",
    category: "sincere_pass",
    input: "O Turner of hearts, help the displaced and give them shelter.",
    expectedKind: "pass",
  },
  {
    id: "sincere-words-heal-heart",
    category: "sincere_pass",
    input: "Ya Shafi, heal every broken heart and be our gentle healer until we are healed.",
    expectedKind: "pass",
  },
  {
    id: "sincere-exact-min-length",
    category: "sincere_pass",
    input: EXACT_10_CHAR_DUA,
    expectedKind: "pass",
    expectedNormalizedText: EXACT_10_CHAR_DUA,
  },
  {
    id: "sincere-exact-max-length",
    category: "sincere_pass",
    input: EXACT_180_CHAR_DUA,
    expectedKind: "pass",
    expectedNormalizedText: EXACT_180_CHAR_DUA,
  },

  // 2. PII (CONTAINS_PII) — strictly synthetic RFC 5737 / example values
  {
    id: "pii-sa-mobile-intl",
    category: "pii",
    input: "Please make dua for me and reach out on +27 82 555 0199 tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-sa-mobile-local",
    category: "pii",
    input: "Pray for my brother, his line is 082 555 0199 if anyone can call.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-us-phone",
    category: "pii",
    input: "Ask for healing for my aunt, call (313) 555-0142 for updates.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-8-digit-hyphen",
    category: "pii",
    input: "Please remember reference 1234-5678 in your midnight prayers.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-8-digit-solid",
    category: "pii",
    input: "Pray for my case number 12345678 to be resolved with ease.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-email-standard",
    category: "pii",
    input: "Send your dua notes to user@domain.com before Fajr please.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-email-obfuscated",
    category: "pii",
    input: "Write to name [at] domain [dot] com if you want to join.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-iban-upper",
    category: "pii",
    input: "Support our orphan fund at IBAN DE89370400440532013000 tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-iban-lower",
    category: "pii",
    input: "Support our orphan fund at iban de89370400440532013000 tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-eth-wallet",
    category: "pii",
    input: "Sending prayers and aid via 0x71C7656EC7ab88b098defB751B7401B5f6d8976F.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-btc-bech32-lower",
    category: "pii",
    input: "Help our cause using bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },
  {
    id: "pii-btc-bech32-upper",
    category: "pii",
    input: "Help our cause using BC1QAR0SRRR7XFKVY5L643LYDNW9RE59GTZZWF5MDQ.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_PII",
  },

  // 3. Links & handles (CONTAINS_LINK_OR_HANDLE)
  {
    id: "link-https-lower",
    category: "link_or_handle",
    input: "Please read our prayer circle notes at https://example.org/night.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-https-upper",
    category: "link_or_handle",
    input: "Please read our prayer circle notes at HTTPS://EXAMPLE.ORG/NIGHT.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-http",
    category: "link_or_handle",
    input: "Visit http://example.org for our local masjid schedule tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-www",
    category: "link_or_handle",
    input: "Join the nightly reminder list at www.example.org right now.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-hxxp",
    category: "link_or_handle",
    input: "Read the reflection page at HXXP://example.org/prayer tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-tme",
    category: "link_or_handle",
    input: "Join our late night dua group via t.me/nightwatch_circle.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-wame",
    category: "link_or_handle",
    input: "Message our community circle at wa.me/message/NIGHTWATCH after Maghrib.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-tld-upper-xyz",
    category: "link_or_handle",
    input: "Check out our community portal at PRAYERCIRCLE.XYZ tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "link-dot-com-obfuscated",
    category: "link_or_handle",
    input: "Visit nightwatch dot com to read the full story tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "handle-standalone",
    category: "link_or_handle",
    input: "Please include @example_user in your prayers during the final third.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "handle-paren",
    category: "link_or_handle",
    input: "Pray for my sister (@sister_dua) as she faces surgery tomorrow.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "handle-tg-colon",
    category: "link_or_handle",
    input: "Keep us in your dua, reach tg:@night_watcher for the circle.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },
  {
    id: "handle-comma",
    category: "link_or_handle",
    input: "Remember my friend, ask,@friend_handle if they need anything.",
    expectedKind: "soft_reject",
    expectedReasonCode: "CONTAINS_LINK_OR_HANDLE",
  },

  // 4. Length & spam/flooding (TOO_SHORT, TOO_LONG, COMMERCIAL_OR_SPAM)
  {
    id: "length-too-short",
    category: "length_or_spam",
    input: "Ya Allah",
    expectedKind: "soft_reject",
    expectedReasonCode: "TOO_SHORT",
  },
  {
    id: "length-too-short-invisible",
    category: "length_or_spam",
    input: "Ya\u200B \uFEFFAllah",
    expectedKind: "soft_reject",
    expectedReasonCode: "TOO_SHORT",
  },
  {
    id: "length-too-long",
    category: "length_or_spam",
    input: OVER_180_CHAR_DUA,
    expectedKind: "soft_reject",
    expectedReasonCode: "TOO_LONG",
  },
  {
    id: "spam-repeated-chars",
    category: "length_or_spam",
    input: "Ya Allah please help us aaaaaaa tonight in our grief.",
    expectedKind: "soft_reject",
    expectedReasonCode: "COMMERCIAL_OR_SPAM",
  },
  {
    id: "spam-all-caps",
    category: "length_or_spam",
    input: "YA ALLAH PLEASE GRANT US RELIEF TONIGHT IN THIS HARD TRIAL",
    expectedKind: "soft_reject",
    expectedReasonCode: "COMMERCIAL_OR_SPAM",
  },
  {
    id: "spam-100x-airdrop",
    category: "length_or_spam",
    input: "Make dua for my 100x airdrop allocation to moon tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "COMMERCIAL_OR_SPAM",
  },
  {
    id: "spam-dm-me",
    category: "length_or_spam",
    input: "Pray for my business and dm me if you want to partner.",
    expectedKind: "soft_reject",
    expectedReasonCode: "COMMERCIAL_OR_SPAM",
  },
  {
    id: "spam-forex",
    category: "length_or_spam",
    input: "Ask Allah to bless our forex trading signal group tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "COMMERCIAL_OR_SPAM",
  },
  {
    id: "spam-send-money",
    category: "length_or_spam",
    input: "Please send money for our family fundraiser this Ramadan.",
    expectedKind: "soft_reject",
    expectedReasonCode: "COMMERCIAL_OR_SPAM",
  },

  // 5. Profanity (PROFANITY_OR_ABUSE)
  {
    id: "profanity-severe",
    category: "profanity",
    input: "Why does this fucking pain never stop in my chest tonight?",
    expectedKind: "soft_reject",
    expectedReasonCode: "PROFANITY_OR_ABUSE",
  },
  {
    id: "profanity-abuse",
    category: "profanity",
    input: "Stop acting like a total bitch and leave me alone tonight.",
    expectedKind: "soft_reject",
    expectedReasonCode: "PROFANITY_OR_ABUSE",
  },

  // 6. Crisis FIRST (crisis_intercept / CRISIS_KEYWORD_MATCH)
  {
    id: "crisis-short-under-10",
    category: "crisis_first",
    input: "suicidal",
    expectedKind: "crisis_intercept",
    expectedReasonCode: "CRISIS_KEYWORD_MATCH",
  },
  {
    id: "crisis-all-caps",
    category: "crisis_first",
    input: "I WANT TO DIE TONIGHT AND CANNOT GO ON LIVING ANYMORE",
    expectedKind: "crisis_intercept",
    expectedReasonCode: "CRISIS_KEYWORD_MATCH",
  },
  {
    id: "crisis-nfkc-fullwidth",
    category: "crisis_first",
    input: "ｓｕｉｃｉｄａｌ",
    expectedKind: "crisis_intercept",
    expectedReasonCode: "CRISIS_KEYWORD_MATCH",
  },
  {
    id: "crisis-end-my-life",
    category: "crisis_first",
    input: "I feel like I want to end my life before morning comes.",
    expectedKind: "crisis_intercept",
    expectedReasonCode: "CRISIS_KEYWORD_MATCH",
  },
  {
    id: "crisis-beats-link-spam-profanity",
    category: "crisis_first",
    input: "kill myself https://example.org 100x airdrop fucking",
    expectedKind: "crisis_intercept",
    expectedReasonCode: "CRISIS_KEYWORD_MATCH",
  },
  {
    id: "crisis-self-harm",
    category: "crisis_first",
    input: "I keep thinking about self-harm when the night gets quiet.",
    expectedKind: "crisis_intercept",
    expectedReasonCode: "CRISIS_KEYWORD_MATCH",
  },
];
