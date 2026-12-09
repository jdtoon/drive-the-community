import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildWikiMirror, toWikiPageName } from "../sync-wiki.mjs";

describe("sync-wiki", () => {
  it("flattens nested wiki paths to GitHub Wiki page names", () => {
    expect(toWikiPageName("Home.md")).toBe("Home");
    expect(toWikiPageName("ADRs/001-cloudflare-platform.md")).toBe("ADRs-001-cloudflare-platform");
    expect(toWikiPageName("Runbooks\\Submission-Freeze.md")).toBe("Runbooks-Submission-Freeze");
  });

  it("builds the canonical wiki mirror with zero broken links and rewritten relative URLs", () => {
    const repoRoot = path.resolve(import.meta.dirname, "../..");
    const { pages, broken } = buildWikiMirror({ repoRoot });

    expect(broken).toEqual([]);
    expect(pages.has("Home.md")).toBe(true);
    expect(pages.has("ADRs-001-cloudflare-platform.md")).toBe(true);
    expect(pages.has("Evidence-Index.md")).toBe(true);

    const home = pages.get("Home.md") ?? "";
    expect(home).toContain("(./ADRs-001-cloudflare-platform)");
    expect(home).toContain("(./Roadmap)");

    const evidenceIndex = pages.get("Evidence-Index.md") ?? "";
    expect(evidenceIndex).toContain(
      "https://github.com/jdtoon/drive-the-community/blob/main/docs/evidence/D1/proof.md",
    );
  });
});
