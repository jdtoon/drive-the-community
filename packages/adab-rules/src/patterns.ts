// Precompiled, linear-time regexes and deterministic checks (zero ReDoS, zero runtime state).

const CRISIS_PATTERN =
  /\b(?:kill my\s?self|end my life|take my own life|want to die|wanna die|wish i (?:was|were) dead|better off dead|commit suicide|suicidal|suicide|hurt my\s?self|harm my\s?self|self[- ]harm|cut my\s?self|overdose|no reason to live|(?:cannot|can't|cant) go on living|end(?:ing)? it all)\b/i;

const OBFUSCATED_AT_GUARD = /(?:\[\s*at\s*\]|\(\s*at\s*\)|\s+at\s+)/i;
const OBFUSCATED_DOT_GUARD = /(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\s+dot\s+)/i;

const OBFUSCATED_EMAIL_BRACKETED_PATTERN =
  /(?:^|[^A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}\s{0,2}(?:\[\s{0,2}at\s{0,2}\]|\(\s{0,2}at\s{0,2}\))\s{0,2}[A-Za-z0-9-]{1,63}(?:\s{0,2}(?:\[\s{0,2}dot\s{0,2}\]|\(\s{0,2}dot\s{0,2}\)|\.)\s{0,2}[A-Za-z0-9-]{1,63}){0,2}\s{0,2}(?:\[\s{0,2}dot\s{0,2}\]|\(\s{0,2}dot\s{0,2}\))\s{0,2}[A-Za-z]{2,10}\b/i;

const OBFUSCATED_EMAIL_WORD_PATTERN =
  /(?:^|[^A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}\s+(?:at|\[\s{0,2}at\s{0,2}\]|\(\s{0,2}at\s{0,2}\))\s+[A-Za-z0-9-]{1,63}(?:\s+(?:dot|\[\s{0,2}dot\s{0,2}\]|\(\s{0,2}dot\s{0,2}\))\s+[A-Za-z0-9-]{1,63}){0,2}\s+(?:dot|\[\s{0,2}dot\s{0,2}\]|\(\s{0,2}dot\s{0,2}\))\s+(?:com|org|net|io|xyz|co|za|uk|app|me|edu|gov|info|biz|ca|au|de|fr|ae|sa|pk|in|my|id|ng|eg|tr|ly|gg|tv|cc)\b/i;

const INTL_PHONE_PATTERN = /(?:^|[\s(,;:])\+\d(?:[\s().-]{0,3}\d){7,14}\b/;
const US_PAREN_PHONE_PATTERN = /(?:^|[\s,;:])\(\d{3}\)\s{0,2}\d{3}[-.\s]\d{4}\b/;
const US_DASH_PHONE_PATTERN = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const SA_PHONE_PATTERN = /\b0[678]\d(?:[\s.-]{0,3}\d){7}\b/;
const EIGHT_PLUS_DIGIT_RUN_PATTERN = /\b\d(?:[\s.-]?\d){7,}\b/;

const IBAN_COMPACT_PATTERN = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/i;
const IBAN_SPACED_PATTERN =
  /\b[A-Z]{2}\d{2}(?:\s{1,3}[A-Z0-9]{4}){2,7}(?:\s{1,3}[A-Z0-9]{1,4})?\b/i;
const EVM_ADDRESS_PATTERN = /\b0x[a-fA-F0-9]{20,}\b/;
const BECH32_BTC_PATTERN = /\bbc1[a-zA-Z0-9]{20,}\b/i;
const LEGACY_BTC_PATTERN = /\b[13][a-km-zA-HJ-NP-Z1-9]{25,34}\b/;
const TRON_ADDRESS_PATTERN = /\bT[A-Za-z1-9]{33}\b/;

const PROTOCOL_OR_WWW_PATTERN = /(?:\b(?:hxxps?|https?):\/\/|\bwww(?:\.|\[\.\]))/i;
const MESSENGER_LINK_PATTERN = /\b(?:t\.me|wa\.me|bit\.ly|tinyurl\.com|discord\.gg)\//i;
const DOMAIN_TLD_PATTERN =
  /(?:^|[^a-z0-9-])[a-z0-9][a-z0-9-]+\.(?:com|org|net|io|xyz|co|za|uk|app|me|ly|gg|info|biz|tv|cc)\b/i;
const OBFUSCATED_DOMAIN_GUARD = /(?:dot|\[\s*\.\s*\]|\(\s*\.\s*\))/i;
const OBFUSCATED_DOMAIN_PATTERN =
  /(?:^|[^a-z0-9-])[a-z0-9][a-z0-9-]+(?:\s{0,2}(?:\[\s{0,2}dot\s{0,2}\]|\(\s{0,2}dot\s{0,2}\)|\[\.\]|\(\.\))\s{0,2}|\s+dot\s+)(?:com|org|net|io|xyz|co|za|uk|app|me|ly|gg|info|biz|tv|cc)\b/i;
const SOCIAL_HANDLE_PATTERN = /(?:^|[\s(,:;])@[a-zA-Z0-9_.]{2,}/;

const REPEATED_CHAR_PATTERN = /(.)\1{5,}/;
const COMMERCIAL_KEYWORD_PATTERN =
  /\b(?:100x|airdrops?|dm me|whatsapp me|telegram me|inbox me|forex|send money|cash\s?app|venmo|paypal me|crypto signals?|guaranteed profits?|buy followers|promo codes?)\b/i;

const PROFANITY_PATTERN =
  /\b(?:fuck(?:ed|er|ers|ing|in|s)?|motherfuck(?:er|ers|ing)?|shit(?:ty|ting)?|bullshit|bitch(?:es|ing)?|assholes?|bastards?|cunts?|dickheads?|cocksuckers?|whores?|sluts?|faggots?|nigg(?:er|ers|a|as)|retards?|retarded|kill yourself)\b/i;

const ALL_CAPS_MIN_LETTERS = 25;
const ALL_CAPS_RATIO_THRESHOLD = 0.75;

const ARABIC_INDIC_PATTERN = /[\u0660-\u0669\u06F0-\u06F9]/;
const ARABIC_INDIC_GLOBAL_PATTERN = /[\u0660-\u0669\u06F0-\u06F9]/g;

function normalizeArabicDigitsForPii(text: string): string {
  if (!ARABIC_INDIC_PATTERN.test(text)) {
    return text;
  }
  return text.replace(ARABIC_INDIC_GLOBAL_PATTERN, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) {
      return String.fromCharCode(48 + (code - 0x0660));
    }
    return String.fromCharCode(48 + (code - 0x06f0));
  });
}

function isEmailLocalChar(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 46 ||
    code === 95 ||
    code === 37 ||
    code === 43 ||
    code === 45
  );
}

function isEmailDomainChar(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 46 ||
    code === 45
  );
}

function isAsciiLetter(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isValidEmailDomain(rawDomain: string): boolean {
  const domain = rawDomain.endsWith(".") ? rawDomain.slice(0, -1) : rawDomain;
  const lastDot = domain.lastIndexOf(".");
  if (lastDot <= 0) {
    return false;
  }

  const tldLen = domain.length - lastDot - 1;
  if (tldLen < 2) {
    return false;
  }

  for (let i = lastDot + 1; i < domain.length; i++) {
    if (!isAsciiLetter(domain.charCodeAt(i))) {
      return false;
    }
  }

  if (domain.startsWith(".") || domain.startsWith("-") || domain.includes("..")) {
    return false;
  }

  return true;
}

function matchesStandardEmailLinear(text: string): boolean {
  let atIdx = text.indexOf("@");
  while (atIdx !== -1) {
    let left = atIdx;
    while (left > 0 && isEmailLocalChar(text.charCodeAt(left - 1))) {
      left--;
    }

    if (left < atIdx) {
      const local = text.slice(left, atIdx);
      if (!local.startsWith(".") && !local.endsWith(".")) {
        let right = atIdx + 1;
        while (right < text.length && isEmailDomainChar(text.charCodeAt(right))) {
          right++;
        }
        if (right > atIdx + 1 && isValidEmailDomain(text.slice(atIdx + 1, right))) {
          return true;
        }
      }
    }

    atIdx = text.indexOf("@", atIdx + 1);
  }
  return false;
}

function matchesObfuscatedEmail(text: string): boolean {
  if (!OBFUSCATED_AT_GUARD.test(text) || !OBFUSCATED_DOT_GUARD.test(text)) {
    return false;
  }
  return OBFUSCATED_EMAIL_BRACKETED_PATTERN.test(text) || OBFUSCATED_EMAIL_WORD_PATTERN.test(text);
}

export function matchesCrisisIntent(normalizedText: string): boolean {
  return CRISIS_PATTERN.test(normalizedText);
}

export function matchesContactPii(normalizedText: string): boolean {
  const piiText = normalizeArabicDigitsForPii(normalizedText);

  return (
    matchesStandardEmailLinear(piiText) ||
    matchesObfuscatedEmail(piiText) ||
    INTL_PHONE_PATTERN.test(piiText) ||
    US_PAREN_PHONE_PATTERN.test(piiText) ||
    US_DASH_PHONE_PATTERN.test(piiText) ||
    SA_PHONE_PATTERN.test(piiText) ||
    EIGHT_PLUS_DIGIT_RUN_PATTERN.test(piiText) ||
    IBAN_COMPACT_PATTERN.test(piiText) ||
    IBAN_SPACED_PATTERN.test(piiText) ||
    EVM_ADDRESS_PATTERN.test(piiText) ||
    BECH32_BTC_PATTERN.test(piiText) ||
    LEGACY_BTC_PATTERN.test(piiText) ||
    TRON_ADDRESS_PATTERN.test(piiText)
  );
}

export function matchesLinkOrHandle(normalizedText: string): boolean {
  return (
    PROTOCOL_OR_WWW_PATTERN.test(normalizedText) ||
    MESSENGER_LINK_PATTERN.test(normalizedText) ||
    DOMAIN_TLD_PATTERN.test(normalizedText) ||
    (OBFUSCATED_DOMAIN_GUARD.test(normalizedText) &&
      OBFUSCATED_DOMAIN_PATTERN.test(normalizedText)) ||
    SOCIAL_HANDLE_PATTERN.test(normalizedText)
  );
}

export function isAllCapsShouting(normalizedText: string): boolean {
  let asciiLetters = 0;
  let asciiUpper = 0;

  for (let i = 0; i < normalizedText.length; i++) {
    const code = normalizedText.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      asciiLetters++;
      asciiUpper++;
    } else if (code >= 97 && code <= 122) {
      asciiLetters++;
    }
  }

  return (
    asciiLetters >= ALL_CAPS_MIN_LETTERS && asciiUpper / asciiLetters > ALL_CAPS_RATIO_THRESHOLD
  );
}

export function matchesCommercialOrSpam(normalizedText: string): boolean {
  return (
    REPEATED_CHAR_PATTERN.test(normalizedText) ||
    isAllCapsShouting(normalizedText) ||
    COMMERCIAL_KEYWORD_PATTERN.test(normalizedText)
  );
}

export function matchesProfanityOrAbuse(normalizedText: string): boolean {
  return PROFANITY_PATTERN.test(normalizedText);
}
