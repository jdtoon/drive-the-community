/**
 * Static gate: forbids raw #RGB/#RGBA/#RRGGBB/#RRGGBBAA hex color literals
 * (including CSS var(--..., #...) fallbacks) and native alert/confirm/prompt
 * calls across UI source and showcase files.
 *
 * Usage: node ./scripts/check-raw-hex.mjs [--root <dir>]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_TARGETS = [
  "packages/globe/src",
  "packages/ui/src",
  "packages/ui/showcase",
  "apps/public-pwa/src",
  "apps/ops-pwa/src",
  "apps/launch-site/src",
];

const SCANNED_EXTENSIONS = new Set([".svelte", ".css", ".ts", ".tsx", ".js", ".mjs"]);
const IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  "dist-showcase",
  "build",
  ".svelte-kit",
  ".wrangler",
]);

const RAW_HEX_RE =
  /(?<![A-Za-z0-9_$-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![A-Za-z0-9_-])/g;

const FORBIDDEN_DIALOG_RE =
  /(?:(?:window|globalThis|self)\s*\??\.\s*(?:alert|confirm|prompt)|(?<![.\w$])(?:alert|confirm|prompt))\s*\(/g;

const SCRIPT_OPEN_RE = /^<script\b[^>]*>/i;
const SCRIPT_CLOSE_RE = /^<\/script\s*>/i;
const STYLE_OPEN_RE = /^<style\b[^>]*>/i;
const STYLE_CLOSE_RE = /^<\/style\s*>/i;

/**
 * Strips /* ... * /, <!-- ... -->, and // comments while preserving string literals and URLs.
 * For .svelte files, // line comments are only stripped inside <script>...</script> blocks.
 */
export function stripCommentsPreservingStrings(source, ext) {
  const isSvelte = ext === ".svelte";
  const isCss = ext === ".css";
  const isHtml = ext === ".html";
  const out = [];
  let i = 0;
  let state = "normal";
  let svelteSection = "markup"; // "markup" | "script" | "style"
  let escapeNext = false;

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1] ?? "";

    if (state === "single" || state === "double" || state === "template") {
      out.push(ch);
      if (escapeNext) {
        escapeNext = false;
      } else if (ch === "\\") {
        escapeNext = true;
      } else if (
        (state === "single" && ch === "'") ||
        (state === "double" && ch === '"') ||
        (state === "template" && ch === "`")
      ) {
        state = "normal";
      }
      i += 1;
      continue;
    }

    if (state === "block_comment") {
      if (ch === "*" && next === "/") {
        out.push(" ", " ");
        i += 2;
        state = "normal";
      } else {
        out.push(ch === "\n" ? "\n" : " ");
        i += 1;
      }
      continue;
    }

    if (state === "line_comment") {
      if (ch === "\n") {
        out.push("\n");
        state = "normal";
      } else if (isSvelte && svelteSection === "script" && source.slice(i).match(SCRIPT_CLOSE_RE)) {
        const closeMatch = source.slice(i).match(SCRIPT_CLOSE_RE);
        out.push(closeMatch[0]);
        i += closeMatch[0].length;
        svelteSection = "markup";
        state = "normal";
      } else {
        out.push(" ");
        i += 1;
      }
      continue;
    }

    if (state === "html_comment") {
      if (source.startsWith("-->", i)) {
        out.push(" ", " ", " ");
        i += 3;
        state = "normal";
      } else {
        out.push(ch === "\n" ? "\n" : " ");
        i += 1;
      }
      continue;
    }

    if (isSvelte && ch === "<") {
      const rest = source.slice(i);
      if (svelteSection === "markup") {
        const scriptOpen = rest.match(SCRIPT_OPEN_RE);
        if (scriptOpen) {
          out.push(scriptOpen[0]);
          i += scriptOpen[0].length;
          if (!scriptOpen[0].endsWith("/>")) {
            svelteSection = "script";
          }
          continue;
        }
        const styleOpen = rest.match(STYLE_OPEN_RE);
        if (styleOpen) {
          out.push(styleOpen[0]);
          i += styleOpen[0].length;
          if (!styleOpen[0].endsWith("/>")) {
            svelteSection = "style";
          }
          continue;
        }
      } else if (svelteSection === "script") {
        const scriptClose = rest.match(SCRIPT_CLOSE_RE);
        if (scriptClose) {
          out.push(scriptClose[0]);
          i += scriptClose[0].length;
          svelteSection = "markup";
          continue;
        }
      } else if (svelteSection === "style") {
        const styleClose = rest.match(STYLE_CLOSE_RE);
        if (styleClose) {
          out.push(styleClose[0]);
          i += styleClose[0].length;
          svelteSection = "markup";
          continue;
        }
      }
    }

    const allowStrings = !isSvelte || svelteSection !== "markup";
    const allowBacktick = allowStrings && !isCss && !(isSvelte && svelteSection === "style");
    const allowBlockComment = !isHtml && (!isSvelte || svelteSection !== "markup");
    const allowLineComment =
      (!isCss && !isHtml && !isSvelte) || (isSvelte && svelteSection === "script");
    const allowHtmlComment = isHtml || (isSvelte && svelteSection === "markup");

    // Normal state
    if (allowStrings && ch === "'") {
      out.push(ch);
      state = "single";
      i += 1;
      continue;
    }
    if (allowStrings && ch === '"') {
      out.push(ch);
      state = "double";
      i += 1;
      continue;
    }
    if (allowBacktick && ch === "`") {
      out.push(ch);
      state = "template";
      i += 1;
      continue;
    }
    if (allowBlockComment && ch === "/" && next === "*") {
      out.push(" ", " ");
      state = "block_comment";
      i += 2;
      continue;
    }
    if (allowLineComment && ch === "/" && next === "/" && source[i - 1] !== ":") {
      out.push(" ", " ");
      state = "line_comment";
      i += 2;
      continue;
    }
    if (allowHtmlComment && source.startsWith("<!--", i)) {
      out.push(" ", " ", " ", " ");
      state = "html_comment";
      i += 4;
      continue;
    }

    out.push(ch);
    i += 1;
  }

  return out.join("");
}

function isExemptSvgOrDataUri(source, matchIndex) {
  const before = source.slice(Math.max(0, matchIndex - 24), matchIndex);
  if (/url\(\s*['"]?$/i.test(before)) {
    return true;
  }

  // Check if inside a data: URI token/string
  let cursor = matchIndex - 1;
  while (cursor >= 0) {
    const c = source[cursor];
    if (c === "'" || c === '"' || c === "`" || c === "(" || c === "\n" || c === "\r") {
      const slice = source.slice(cursor + 1, matchIndex).trimStart();
      return /^data:/i.test(slice);
    }
    if (/\s/.test(c)) {
      const slice = source.slice(cursor + 1, matchIndex);
      if (/^data:/i.test(slice)) return true;
    }
    cursor -= 1;
  }

  return /^data:/i.test(source.slice(0, matchIndex).trimStart());
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text[i] === "\n") line += 1;
  }
  return line;
}

/**
 * Scans a single file's content and returns structured violation objects.
 */
export function scanSourceContent(source, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const stripped = stripCommentsPreservingStrings(source, ext);
  const violations = [];

  RAW_HEX_RE.lastIndex = 0;
  let hexMatch = RAW_HEX_RE.exec(stripped);
  while (hexMatch !== null) {
    if (!isExemptSvgOrDataUri(stripped, hexMatch.index)) {
      violations.push({
        file: filePath,
        line: lineNumberAt(stripped, hexMatch.index),
        kind: "raw-hex",
        match: hexMatch[0],
      });
    }
    hexMatch = RAW_HEX_RE.exec(stripped);
  }

  FORBIDDEN_DIALOG_RE.lastIndex = 0;
  let dialogMatch = FORBIDDEN_DIALOG_RE.exec(stripped);
  while (dialogMatch !== null) {
    violations.push({
      file: filePath,
      line: lineNumberAt(stripped, dialogMatch.index),
      kind: "native-dialog",
      match: dialogMatch[0].trim(),
    });
    dialogMatch = FORBIDDEN_DIALOG_RE.exec(stripped);
  }

  return violations;
}

function collectFiles(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (SCANNED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
}

export function scanRawHex(options = {}) {
  const root = path.resolve(options.root ?? process.cwd());
  const targets = options.targets ?? DEFAULT_TARGETS;
  const files = [];

  for (const rel of targets) {
    collectFiles(path.resolve(root, rel), files);
  }

  const violations = [];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const relPath = path.relative(root, file);
    violations.push(...scanSourceContent(content, relPath));
  }

  return {
    checkedFiles: files.length,
    violations,
  };
}

function parseRootArg(argv) {
  const idx = argv.indexOf("--root");
  if (idx !== -1 && argv[idx + 1]) {
    return path.resolve(argv[idx + 1]);
  }
  return process.cwd();
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isDirectExecution()) {
  const root = parseRootArg(process.argv.slice(2));
  const result = scanRawHex({ root });

  if (result.violations.length > 0) {
    const formatted = result.violations
      .map((v) => `  - ${v.file}:${v.line} [${v.kind}] ${v.match}`)
      .join("\n");
    console.error(`Raw hex / native dialog gate failed:\n${formatted}`);
    process.exit(1);
  }

  console.log(`check:raw-hex OK (${result.checkedFiles} UI files, 0 raw hex or native dialogs)`);
}
