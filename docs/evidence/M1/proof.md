# Verification Proof — `M1` (Issue #20)

- **Issue:** [#20](https://github.com/jdtoon/drive-the-community/issues/20) — `[M1] Build @final-third/adab-rules deterministic <1ms pre-filter`
- **Package:** `@final-third/adab-rules@0.1.0` (`packages/adab-rules/`)
- **Branch:** `feat/m1-adab-rules`
- **Environment:** Local workspace (`Node.js v26.3.0`, `Vitest v3.1.4`, `TypeScript 5.8.3`, `Biome 2.4.15`)
- **Dependencies:** Zero runtime dependencies (`package.json` has no `dependencies`), zero network/storage I/O, zero `Date.now()`, zero `new Date()`, zero `Math.random()`.
- **Privacy Note:** All phone numbers, emails, IBANs, and wallet strings below are strictly synthetic test vectors (RFC 2606/5737 style, fictitious `+27 82 555 01xx` / `(313) 555-0142` ranges, standard German IBAN format example `DE89...`, and public documentation wallet examples). Zero real PII is included.

---

## 1. Golden Fixture Matrix (56 Cases)

| # | Fixture ID | Category | Synthetic / Redacted Fixture Summary | Expected Outcome | Actual Outcome | Result |
|---|---|---|---|---|---|---|
| 1 | `sincere-en-guidance` | `sincere_pass` | English sincere dua for family peace and guidance | `pass` | `pass` | PASS |
| 2 | `sincere-ar-tashkeel` | `sincere_pass` | Arabic dua with full tashkeel (`اللَّهُمَّ اشْفِ أُمِّي...`) | `pass` (tashkeel preserved) | `pass` (tashkeel preserved) | PASS |
| 3 | `sincere-translit` | `sincere_pass` | Transliterated dua (`Rabbana atina fid-dunya...`) | `pass` | `pass` | PASS |
| 4 | `sincere-grief-mother` | `sincere_pass` | `"Ya Allah, ease my mother's pain..."` | `pass` | `pass` | PASS |
| 5 | `sincere-grief-father` | `sincere_pass` | `"I am grieving my father tonight..."` | `pass` | `pass` | PASS |
| 6 | `sincere-tired-dunya` | `sincere_pass` | `"I feel so tired of this dunya..."` | `pass` | `pass` | PASS |
| 7 | `sincere-patience-hardship` | `sincere_pass` | `"Ya Rabb, grant me patience in hardship..."` | `pass` | `pass` | PASS |
| 8 | `sincere-dying-faith` | `sincere_pass` | `"O Allah, protect me from dying without faith..."` | `pass` | `pass` | PASS |
| 9 | `sincere-year-2026` | `sincere_pass` | Community healing dua containing 4-digit year `2026` | `pass` | `pass` | PASS |
| 10 | `sincere-word-hellfire` | `sincere_pass` | Supplication containing `"hellfire"` (false-positive guard) | `pass` | `pass` | PASS |
| 11 | `sincere-words-help-shelter` | `sincere_pass` | Supplication containing `"help"` and `"shelter"` | `pass` | `pass` | PASS |
| 12 | `sincere-words-heal-heart` | `sincere_pass` | Supplication containing `"heal"`, `"heart"`, `"healer"`, `"healed"` | `pass` | `pass` | PASS |
| 13 | `sincere-exact-min-length` | `sincere_pass` | Exact `DUA_MIN_LENGTH` (`10` chars) input | `pass` | `pass` | PASS |
| 14 | `sincere-exact-max-length` | `sincere_pass` | Exact `DUA_MAX_LENGTH` (`180` chars) input | `pass` | `pass` | PASS |
| 15 | `pii-sa-mobile-intl` | `pii` | Synthetic SA international mobile (`+27 82 555 0199`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 16 | `pii-sa-mobile-local` | `pii` | Synthetic SA local mobile (`082 555 0199`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 17 | `pii-us-phone` | `pii` | Synthetic US phone (`(313) 555-0142`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 18 | `pii-8-digit-hyphen` | `pii` | Hyphenated 8-digit sequence (`1234-5678`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 19 | `pii-8-digit-solid` | `pii` | Contiguous 8-digit sequence (`12345678`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 20 | `pii-email-standard` | `pii` | Synthetic email (`user@domain.com`, must beat `@handle`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 21 | `pii-email-obfuscated` | `pii` | Obfuscated email (`name [at] domain [dot] com`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 22 | `pii-iban-upper` | `pii` | Uppercase synthetic IBAN (`DE89370400440532013000`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 23 | `pii-iban-lower` | `pii` | Lowercase synthetic IBAN (`de89370400440532013000`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 24 | `pii-eth-wallet` | `pii` | Synthetic EVM wallet (`0x71C7...76F`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 25 | `pii-btc-bech32-lower` | `pii` | Lowercase Bech32 BTC address (`bc1qar0s...5mdq`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 26 | `pii-btc-bech32-upper` | `pii` | Uppercase Bech32 BTC address (`BC1QAR0S...5MDQ`) | `soft_reject:CONTAINS_PII` | `soft_reject:CONTAINS_PII` | PASS |
| 27 | `link-https-lower` | `link_or_handle` | Lowercase `https://example.org/night` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 28 | `link-https-upper` | `link_or_handle` | Uppercase `HTTPS://EXAMPLE.ORG/NIGHT` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 29 | `link-http` | `link_or_handle` | Plain `http://example.org` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 30 | `link-www` | `link_or_handle` | `www.example.org` prefix | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 31 | `link-hxxp` | `link_or_handle` | Defanged `HXXP://example.org/prayer` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 32 | `link-tme` | `link_or_handle` | Telegram invite `t.me/nightwatch_circle` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 33 | `link-wame` | `link_or_handle` | WhatsApp link `wa.me/message/NIGHTWATCH` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 34 | `link-tld-upper-xyz` | `link_or_handle` | Uppercase TLD `PRAYERCIRCLE.XYZ` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 35 | `link-dot-com-obfuscated` | `link_or_handle` | Obfuscated `nightwatch dot com` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 36 | `handle-standalone` | `link_or_handle` | Standalone `@example_user` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 37 | `handle-paren` | `link_or_handle` | Parenthesized `(@sister_dua)` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 38 | `handle-tg-colon` | `link_or_handle` | Colon-prefixed `tg:@night_watcher` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 39 | `handle-comma` | `link_or_handle` | Comma-adjacent `ask,@friend_handle` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | `soft_reject:CONTAINS_LINK_OR_HANDLE` | PASS |
| 40 | `length-too-short` | `length_or_spam` | 8-char input (`"Ya Allah"`, `< 10` chars) | `soft_reject:TOO_SHORT` | `soft_reject:TOO_SHORT` | PASS |
| 41 | `length-too-short-invisible` | `length_or_spam` | Zero-width padded `< 10` visible chars | `soft_reject:TOO_SHORT` | `soft_reject:TOO_SHORT` | PASS |
| 42 | `length-too-long` | `length_or_spam` | `> 180` char normalized input | `soft_reject:TOO_LONG` | `soft_reject:TOO_LONG` | PASS |
| 43 | `spam-repeated-chars` | `length_or_spam` | Repeated character flooding (`aaaaaaa`) | `soft_reject:COMMERCIAL_OR_SPAM` | `soft_reject:COMMERCIAL_OR_SPAM` | PASS |
| 44 | `spam-all-caps` | `length_or_spam` | `> 75%` ALL CAPS (`>= 25` ASCII letters) | `soft_reject:COMMERCIAL_OR_SPAM` | `soft_reject:COMMERCIAL_OR_SPAM` | PASS |
| 45 | `spam-100x-airdrop` | `length_or_spam` | Promo phrase `100x airdrop` | `soft_reject:COMMERCIAL_OR_SPAM` | `soft_reject:COMMERCIAL_OR_SPAM` | PASS |
| 46 | `spam-dm-me` | `length_or_spam` | Solicitation phrase `dm me` | `soft_reject:COMMERCIAL_OR_SPAM` | `soft_reject:COMMERCIAL_OR_SPAM` | PASS |
| 47 | `spam-forex` | `length_or_spam` | Commercial phrase `forex` | `soft_reject:COMMERCIAL_OR_SPAM` | `soft_reject:COMMERCIAL_OR_SPAM` | PASS |
| 48 | `spam-send-money` | `length_or_spam` | Solicitation phrase `send money` | `soft_reject:COMMERCIAL_OR_SPAM` | `soft_reject:COMMERCIAL_OR_SPAM` | PASS |
| 49 | `profanity-severe` | `profanity` | Severe profanity with calm guidance check | `soft_reject:PROFANITY_OR_ABUSE` | `soft_reject:PROFANITY_OR_ABUSE` | PASS |
| 50 | `profanity-abuse` | `profanity` | Abusive term with calm guidance check | `soft_reject:PROFANITY_OR_ABUSE` | `soft_reject:PROFANITY_OR_ABUSE` | PASS |
| 51 | `crisis-short-under-10` | `crisis_first` | `"suicidal"` (8 chars, beats `TOO_SHORT`) | `crisis_intercept:CRISIS_KEYWORD_MATCH` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | PASS |
| 52 | `crisis-all-caps` | `crisis_first` | ALL-CAPS crisis statement (beats `COMMERCIAL_OR_SPAM`) | `crisis_intercept:CRISIS_KEYWORD_MATCH` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | PASS |
| 53 | `crisis-nfkc-fullwidth` | `crisis_first` | Fullwidth NFKC `"ｓｕｉｃｉｄａｌ"` (`< 10` chars) | `crisis_intercept:CRISIS_KEYWORD_MATCH` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | PASS |
| 54 | `crisis-end-my-life` | `crisis_first` | Acute phrase `"end my life"` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | PASS |
| 55 | `crisis-beats-link-spam-profanity` | `crisis_first` | Crisis + URL + `100x airdrop` + profanity combined | `crisis_intercept:CRISIS_KEYWORD_MATCH` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | PASS |
| 56 | `crisis-self-harm` | `crisis_first` | Acute phrase `"self-harm"` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | `crisis_intercept:CRISIS_KEYWORD_MATCH` | PASS |

---

## 2. Normalization, Purity & Latency Benchmark

- **Normalization (`normalizeDuaText`):** Verified NFKC conversion of fullwidth ASCII, stripping of `\u200B-\u200D\uFEFF\u2060\u00AD`, collapsing repeated whitespace, trimming, and preserving Arabic diacritics/tashkeel (`\u064E`, `\u0651`, `\u0670`).
- **Purity Scan:** `packages/adab-rules/package.json` defines zero `dependencies`, and `packages/adab-rules/src/**` contains zero calls to `Date.now()`, `new Date()`, or `Math.random()`.
- **Exhaustiveness:** `assertNeverOutcome` enforces exhaustive switching over `PreFilterOutcome` and throws on unexpected runtime values.
- **Latency Benchmark (Node.js v26.3.0, warmed JIT):**
  - Workload: `100` full passes over all `56` golden fixtures (`5,600` calls to `preFilterDua`)
  - Total elapsed time: **`26.317 ms`**
  - Average per call: **`0.00470 ms`** (`4.70 µs`, well below the `< 1 ms` budget)

---

## 3. Automated Test & Gate Summary

- **Vitest Suite (`pnpm --filter @final-third/adab-rules test`):**
  - `tests/golden-matrix.test.ts`: **58 passed** (matrix coverage & invariant assertions, 56 golden fixture cases, warm guidance verification across all 6 `SoftRejectReason` codes)
  - `tests/normalization-and-purity.test.ts`: **5 passed** (`ADAB_RULE_VERSION`, `normalizeDuaText`, `assertNeverOutcome`, static purity scan, 500+ call sub-millisecond latency check)
  - `tests/adversarial-regression.test.ts`: **5 passed** (linear-time 50KB ReDoS resilience `<= 5ms` across pathological inputs, 180-char near-match `< 1ms` avg, zero-width & fullwidth obfuscation, Arabic-Indic `٠-٩` & Extended Arabic-Indic `۰-۹` 8+ digit PII detection while allowing 4-digit years like `٢٠٢٦`)
  - **Total:** `3` test files, **`68 passed (68)`**
- **Full Repo Verification (`pnpm check:all && pnpm build`):**
  - `check:version-drift`, `check:wiki-links`, `check:bloat`, `lint` (Biome), `typecheck`, `test` (`68/68` `@final-third/adab-rules` + `26/26` `@final-third/solar-math`), and `build` all green.
