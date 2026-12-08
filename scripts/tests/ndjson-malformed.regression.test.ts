import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  collectDeployedWorkersFromOutputDir,
  parseWranglerOutputNdjson,
} from "../lib/deploy-env-helpers.mjs";

describe("wrangler NDJSON malformed-line resilience", () => {
  it("skips malformed or truncated NDJSON lines and preserves valid deploy entries", () => {
    const ndjson = [
      JSON.stringify({ type: "deploy", worker_name: "final-third-public-gw-staging" }),
      '{"type":"deploy","worker_name":"truncated',
      "not-valid-json",
      JSON.stringify({ type: "deploy", worker_name: "final-third-ops-gw-staging" }),
    ].join("\n");

    expect(parseWranglerOutputNdjson(ndjson)).toEqual([
      "final-third-public-gw-staging",
      "final-third-ops-gw-staging",
    ]);
  });

  it("collects deployed workers from intact files even when another wrangler-output file has a truncated line", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "ft-ndjson-malformed-"));
    try {
      writeFileSync(
        join(tempDir, "wrangler-output-1.json"),
        `${JSON.stringify({ type: "deploy", worker_name: "final-third-public-gw-staging" })}\n`,
        "utf8",
      );
      writeFileSync(
        join(tempDir, "wrangler-output-2.json"),
        '{"type":"deploy","worker_name":"final-third-ops-gw-staging"\n',
        "utf8",
      );

      expect(collectDeployedWorkersFromOutputDir(tempDir)).toEqual([
        "final-third-public-gw-staging",
      ]);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
