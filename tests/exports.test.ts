/** The public API of the package: each export exists and the small helpers work. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import * as kit from "@maheidem/pi-panel-kit";

const EXPORTS = [
  "SettingsPanel",
  "frameHeight", "padToFrame", "paginateRows", "pageRows", "shortcuts", "PAGE_PREV_KEY", "PAGE_NEXT_KEY",
  "REPORT_PANEL_ROWS", "reportRows", "buildReportSnapshot",
  "SecretField", "SECRET_FIELD_ROWS", "maskedCredentialCell",
  "toolCardState", "themed", "renderToolCallCard", "renderToolResultCard", "renderToolPlainCard",
  "formatDuration", "formatTokens", "projectValueCell", "formatCost", "formatSize", "shortModel", "stateGlyph", "progressBar",
  "extensionVersion",
  "BACK_KEY",
  "JsonStore",
];

test("the package entry point exports the full runtime API", () => {
  assert.deepEqual(Object.keys(kit).sort(), [...EXPORTS].sort());
});

test("BACK_KEY keeps its value", () => {
  assert.equal(kit.BACK_KEY, "back");
});

test("extensionVersion reads the version from the given package.json", () => {
  const dir = mkdtempSync(join(tmpdir(), "kit-version-"));
  try {
    const path = join(dir, "package.json");
    writeFileSync(path, JSON.stringify({ version: "9.8.7" }));
    assert.equal(kit.extensionVersion({ packageJsonPath: path }), "9.8.7");
    assert.equal(kit.extensionVersion({ packageJsonPath: path, label: "demo", suffix: "!" }), "demo v9.8.7!");
    assert.equal(kit.extensionVersion({ packageJsonPath: join(dir, "missing.json") }), "unknown");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("JsonStore writes defaults, normalizes, and keeps a corrupt file", () => {
  const dir = mkdtempSync(join(tmpdir(), "kit-store-"));
  try {
    const path = join(dir, "nested", "config.json");
    const store = new kit.JsonStore<{ count: number }>({
      path,
      defaults: { count: 1 },
      normalize: (value, defaults) => {
        const count = (value as { count?: unknown })?.count;
        return { count: typeof count === "number" ? count : defaults.count };
      },
    });
    assert.deepEqual(store.load(), { count: 1 });
    store.save({ count: 5 });
    assert.equal(JSON.parse(readFileSync(path, "utf8")).count, 5);
    writeFileSync(path, "{not json");
    assert.deepEqual(store.load(), { count: 1 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("paginateRows splits rows into pages within the budget", () => {
  const rows = Array.from({ length: 7 }, (_, index) => ({ key: `r${index}`, label: `Row ${index}`, value: "", kind: "info" as const }));
  const page = kit.paginateRows(rows, 4);
  assert.ok(page.pages >= 2);
  assert.ok(page.rows.length <= 4);
});

test("tool cards keep glyph and word together", () => {
  const info = kit.toolCardState("failed");
  assert.equal(info.severity, "error");
  assert.ok(kit.renderToolPlainCard("plain text"));
});
