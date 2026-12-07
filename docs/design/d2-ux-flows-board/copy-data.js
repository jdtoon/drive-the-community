/**
 * Single source of truth for D2 screen metadata, edge states, respectful micro-copy,
 * soft-rejection guidance, Crisis Care helplines, and keyboard/ARIA specifications.
 */

export const SCREENS_META = [
  {
    id: "01",
    shortLabel: "01 · Globe Day",
    title: "01 · Live 3D Globe (Daytime Mode)",
    surface: "Public PWA (apps/public-pwa)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Happy" },
      { id: "loading", label: "Loading" },
      { id: "empty", label: "Empty (0 Beacons)" },
      { id: "error", label: "Error (Degraded)" },
      { id: "offline", label: "Offline" },
      { id: "dawn", label: "Window Boundary" },
    ],
    tabOrder:
      "Topbar mode switch -> Interactive 3D Globe canvas (ArrowLeft/ArrowRight) -> Send a Private Dua -> Preview 3 AM Watch -> + Save .ics",
    ariaLive: "Announces active meridian band updates and launched Dua comet arcs politely.",
  },
  {
    id: "02",
    shortLabel: "02 · Globe 3 AM",
    title: "02 · Live 3D Globe (3 AM Local Night Mode)",
    surface: "Public PWA (apps/public-pwa)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Happy" },
      { id: "loading", label: "Loading" },
      { id: "empty", label: "Empty (Solo Beacon)" },
      { id: "error", label: "Error (Degraded)" },
      { id: "offline", label: "Offline" },
      { id: "dawn", label: "Dawn (Fajr Reached)" },
    ],
    tabOrder:
      "Topbar mode switch -> 3D Globe centered on local meridian -> Enter Night Watch -> Quiet Qiyam -> My Receipts",
    ariaLive: "Announces Fajr countdown milestones and calm transition to Daytime at Fajr.",
  },
  {
    id: "03",
    shortLabel: "03 · Composer",
    title: "03 · Private Dua Composer + AI Adab Guardian",
    surface: "Public PWA (apps/public-pwa)",
    defaultState: "compose",
    states: [
      { id: "compose", label: "Compose" },
      { id: "submitting", label: "Submitting" },
      { id: "approved", label: "Approved + Receipt" },
      { id: "soft-reject", label: "Soft-Rejected" },
      { id: "hold", label: "Borderline Hold" },
      { id: "crisis", label: "Crisis Sanctuary" },
      { id: "offline", label: "Offline Blocked" },
      { id: "error", label: "Error / Rate Limit" },
    ],
    tabOrder:
      "Back button -> 7 category chips -> Dua textarea -> Coarse city toggle -> Send Into the Night (or verdict CTAs)",
    ariaLive:
      "Announces submitting state and exact AI Adab outcome (Approved, Adab Guidance, Hold, or Care Sanctuary).",
  },
  {
    id: "04",
    shortLabel: "04 · Ameen Deck",
    title: "04 · Night Watch Single-Card Ameen Deck",
    surface: "Public PWA (apps/public-pwa)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Card" },
      { id: "ripple-sent", label: "Ripple Sent" },
      { id: "flag-modal", label: "Flag Modal" },
      { id: "empty", label: "All Caught Up" },
      { id: "loading", label: "Loading" },
      { id: "error", label: "Error" },
      { id: "offline", label: "Offline" },
      { id: "dawn", label: "Dawn Transition" },
    ],
    tabOrder:
      "Back -> Flag button -> Say Ameen -> Next Quiet Dua -> Quiet Qiyam (Flag Modal traps Tab & closes on Escape)",
    ariaLive:
      'Announces "Ameen sent — And for you the same", card index changes, and discreet flag confirmation.',
  },
  {
    id: "05",
    shortLabel: "05 · Receipts",
    title: "05 · My Private Duas & Receipts",
    surface: "Public PWA (apps/public-pwa)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Active List" },
      { id: "live-update", label: "Live Count Update" },
      { id: "import-receipt", label: "Import Receipt" },
      { id: "delete-confirm", label: "Delete Confirm" },
      { id: "expired", label: "Expired (48h)" },
      { id: "empty", label: "Empty" },
      { id: "loading", label: "Loading" },
      { id: "error", label: "Error" },
      { id: "offline", label: "Offline" },
    ],
    tabOrder:
      "Back -> Import token input & button -> Copy Token / Share Card / Delete Now per receipt (Delete Modal traps Tab & Escape)",
    ariaLive: "Announces live Ameen tally increments, token copy, import errors, and hard-delete.",
  },
  {
    id: "06",
    shortLabel: "06 · Quiet Qiyam",
    title: "06 · Quiet Qiyam Companion",
    surface: "Public PWA (apps/public-pwa)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Quran Tab" },
      { id: "prophetic", label: "Prophetic Duas Tab" },
      { id: "audio-playing", label: "Audio Playing" },
      { id: "audio-loading", label: "Audio Loading" },
      { id: "audio-error", label: "Audio Error" },
      { id: "offline", label: "Offline (Bundled)" },
      { id: "error", label: "LaunchGood Fallback" },
      { id: "dawn", label: "Dawn (Fajr 00:00)" },
    ],
    tabOrder:
      "Back -> Tablist (Quran / Prophetic Duas via ArrowLeft/Right) -> Audio Listen/Pause -> Optional LaunchGood link",
    ariaLive: "Announces tab switch, audio playback status, and Fajr completion state.",
  },
  {
    id: "07",
    shortLabel: "07 · Share Card",
    title: "07 · Zero-PII 9:16 Shareable Night Card",
    surface: "Public PWA (apps/public-pwa)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Preview (9:16)" },
      { id: "share", label: "Share Sheet" },
      { id: "png-download", label: "PNG Saved" },
      { id: "loading", label: "Rendering" },
      { id: "empty", label: "Zero Activity" },
      { id: "error", label: "Export Error" },
      { id: "offline", label: "Offline Capable" },
    ],
    tabOrder: "Back -> Share Card (Web Share) -> Download PNG",
    ariaLive: "Announces 9:16 PNG export readiness and share/download confirmation.",
  },
  {
    id: "08",
    shortLabel: "08 · Ops Inbox",
    title: "08 · Private Ops — Adab Review Inbox",
    surface: "Private Ops PWA (apps/ops-pwa · #22162B)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Flagged List" },
      { id: "action-confirm", label: "Action Confirm Modal" },
      { id: "access-denied", label: "Access 401/403" },
      { id: "empty", label: "Clear Queue" },
      { id: "loading", label: "Loading" },
      { id: "error", label: "API Error" },
      { id: "offline", label: "Offline Blocked" },
    ],
    tabOrder:
      "Shard filter pills -> Queue item actions (Approve / Remove / Confirm Crisis Hold) -> Modal reason note & confirm",
    ariaLive: "Announces immutable audit recording upon moderator decision.",
  },
  {
    id: "09",
    shortLabel: "09 · Ops Telemetry",
    title: "09 · Private Ops — Telemetry & Audit Trail",
    surface: "Private Ops PWA (apps/ops-pwa · #22162B)",
    defaultState: "happy",
    states: [
      { id: "happy", label: "Telemetry & Audit" },
      { id: "toggle-confirm", label: "Slow-Mode Confirm" },
      { id: "judge-readonly", label: "Judge Read-Only" },
      { id: "empty", label: "Empty Log" },
      { id: "loading", label: "Loading" },
      { id: "error", label: "API Error" },
      { id: "offline", label: "Offline Blocked" },
    ],
    tabOrder:
      "Shard control toggles (Slow-Mode / Emergency Pause) -> Confirm modal -> Audit trail region",
    ariaLive: "Announces guardrail control changes and audit log refresh.",
  },
];

export const DUA_CATEGORIES = [
  "Healing",
  "Family",
  "Guidance",
  "Grief",
  "Gratitude",
  "Ummah",
  "Quiet Struggle",
];

export const FLAG_REASONS = [
  "Inappropriate or off-topic",
  "Personal contact info",
  "Spam or promotion",
];

export const SOFT_REJECT_REASONS = [
  {
    code: "TOO_SHORT",
    label: "TOO_SHORT (<10)",
    heading: "Add a few gentle words.",
    body: "Please write at least 10 characters so others in the night watch know how to say Ameen with you. Nothing was saved.",
    tip: "Share one brief sentence — even a single sincere request is enough.",
  },
  {
    code: "TOO_LONG",
    label: "TOO_LONG (>180)",
    heading: "Keep it brief for the quiet card.",
    body: "Please trim your dua to 180 characters or fewer so it rests comfortably on a single Night Watch card. Nothing was saved.",
    tip: "Focus on the core need in your heart; Allah knows every unspoken detail.",
  },
  {
    code: "CONTAINS_LINK_OR_HANDLE",
    label: "LINK / HANDLE",
    heading: "Keep the space free of links.",
    body: "For everyone's calm and safety, please remove links, handles, or external invites before sending. Nothing was saved.",
    tip: "Remove URLs, domains, or @handles while keeping your sincere supplication.",
  },
  {
    code: "CONTAINS_PII",
    label: "PII / CONTACT",
    heading: "Let's keep this private and safe.",
    body: 'Our guardian noticed a phone number, email, or account detail in your note. Use initials or "a loved one" instead — nothing was saved or logged.',
    tip: 'Write "my sister" or "a loved one" instead of a full name, phone number, or address.',
  },
  {
    code: "COMMERCIAL_OR_SPAM",
    label: "SPAM / PROMO",
    heading: "This space is only for sincere dua.",
    body: "Please share a genuine, heartfelt supplication without promotions, fundraising asks, or repeated text. Nothing was saved.",
    tip: "Remove promotional phrases or repeated characters and share a calm prayer.",
  },
  {
    code: "PROFANITY_OR_ABUSE",
    label: "PROFANITY / ABUSE",
    heading: "Please soften your wording.",
    body: "This space is held in adab and gentleness. Please rephrase without harsh or hurtful words — nothing was saved.",
    tip: "Ask for justice, relief, or protection in gentle, dignified words.",
  },
  {
    code: "AI_ADAB_LAYER2",
    label: "AI ADAB (LAYER 2)",
    heading: "Let's hold this gently in adab.",
    body: "Our guardian noticed wording that may feel harsh, sectarian, or identifying. Rephrase with quiet sincerity and try again — nothing was saved.",
    tip: "Keep your prayer focused on mercy, healing, guidance, or peace.",
  },
];

export const CRISIS_HELPLINES = [
  { label: "SADAG 24h Crisis Line (ZA)", value: "0800 567 567" },
  { label: "988 Suicide & Crisis Lifeline (US / CA)", value: "Call or Text 988" },
  { label: "UK NHS 111 / Samaritans", value: "111 · 116 123" },
  { label: "International Support", value: "findahelpline.com" },
];

export const SAMPLE_DUAS = [
  {
    id: "dua-1",
    category: "Healing",
    city: "Cairo",
    ago: "14m ago",
    text: "Ya Shafi, grant my mother quiet rest tonight and ease the pain she hides behind her smile before surgery tomorrow.",
    ameens: 42,
  },
  {
    id: "dua-2",
    category: "Guidance",
    city: "Kuala Lumpur",
    ago: "6m ago",
    text: "I am standing at a crossroads I cannot see past. Open the door that holds barakah and close softly what would harm my heart.",
    ameens: 29,
  },
  {
    id: "dua-3",
    category: "Quiet Struggle",
    city: "Somewhere on Earth",
    ago: "2m ago",
    text: "Keep my heart steady when the house is quiet and worries grow loud. Replace my exhaustion with tawakkul and unseen relief.",
    ameens: 61,
  },
];

export const SAMPLE_RECEIPTS = [
  {
    id: "rcp-1",
    token: "thl_emea_9f3c••••8a21",
    category: "Healing",
    city: "Cape Town",
    ameens: 18,
    citiesReached: 7,
    remaining: "41h left",
    expired: false,
  },
  {
    id: "rcp-2",
    token: "thl_emea_4b12••••c09e",
    category: "Guidance",
    city: "Somewhere on Earth",
    ameens: 9,
    citiesReached: 4,
    remaining: "19h left",
    expired: false,
  },
];

export const SAMPLE_CITIES = [
  { name: "Makkah", lat: 21.4, lon: 39.8, active: true },
  { name: "Cairo", lat: 30.0, lon: 31.2, active: true },
  { name: "Istanbul", lat: 41.0, lon: 29.0, active: true },
  { name: "Cape Town", lat: -33.9, lon: 18.4, active: true },
  { name: "Casablanca", lat: 33.6, lon: -7.6, active: false },
  { name: "London", lat: 51.5, lon: -0.1, active: false },
  { name: "Karachi", lat: 24.9, lon: 67.0, active: true },
  { name: "Kuala Lumpur", lat: 3.1, lon: 101.7, active: false },
  { name: "Jakarta", lat: -6.2, lon: 106.8, active: false },
  { name: "New York", lat: 40.7, lon: -74.0, active: false },
];

export const OPS_QUEUE = [
  {
    id: "mod-101",
    shard: "EMEA",
    source: "AI Flagged · Ambiguous Adab",
    ago: "4m ago",
    excerpt:
      "Ya Allah, settle the dispute between our two families in peace and soften every stubborn heart.",
  },
  {
    id: "mod-102",
    shard: "AMERICAS",
    source: "User Report (1 flag)",
    ago: "11m ago",
    excerpt:
      "Please pray my brother finds steady work this month after losing his job without warning.",
  },
];

export const OPS_AUDIT_ROWS = [
  {
    time: "03:09Z",
    actor: "adab-rules-v1",
    decision: "soft_rejected",
    reason: "CONTAINS_PII",
    shard: "EMEA",
    hash: "sha256:8e4a…19f0",
  },
  {
    time: "03:04Z",
    actor: "workers-ai-v1",
    decision: "crisis_intercept",
    reason: "CRISIS_DISTRESS",
    shard: "APAC",
    hash: "sha256:3c1d…7b42",
  },
  {
    time: "02:58Z",
    actor: "mod-ops-01",
    decision: "approved",
    reason: "SINCERE_FAMILY_DUA",
    shard: "EMEA",
    hash: "sha256:a91b…55e1",
  },
];
