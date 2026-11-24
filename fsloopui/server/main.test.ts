import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { writeRun } from "../fixtures/make.ts";
import { startServer } from "./main.ts";

const NOW = Date.parse("2026-11-16T10:00:00Z");
const temp = mkdtempSync(join(tmpdir(), "fsloopui-main-"));
const root = join(temp, "projects");
const runs = join(root, "app", ".claude", "fsloop", "runs");
for (const id of ["a0000001", "b0000002", "c0000003"]) writeRun(join(runs, id), { id, mtime: NOW, now: NOW, record: true });
afterAll(() => rmSync(temp, { recursive: true, force: true }));

describe("startup-line-counts-zero-runs (audit 2026-11-24)", () => {
  test("the start line counts the run folders on disk, before the store's first tick", async () => {
    const started = await startServer({ roots: [root], port: 0, intervalMs: 60_000 });
    try {
      expect(started.runs).toBe(3);
    } finally {
      await started.close();
    }
  });
});
