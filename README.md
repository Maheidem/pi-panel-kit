# @maheidem/pi-panel-kit

Shared UI parts for [pi](https://pi.dev) extensions. One package replaces the copies of the
control-panel files that each extension kept before.

This package is a library. It is not a pi extension and it has no `pi` manifest key.

## Install

Add the kit to the `dependencies` of your extension:

```bash
npm install @maheidem/pi-panel-kit
```

pi supplies `@earendil-works/pi-coding-agent` and `@earendil-works/pi-tui` at run time.
Declare them as `peerDependencies` with `"*"` in your extension. Do not put them in `dependencies`.

## Usage

```ts
import { SettingsPanel, type PanelResult, extensionVersion } from "@maheidem/pi-panel-kit";
```

The package ships compiled JavaScript (`dist/*.js`) and declarations (`dist/*.d.ts`).
The real pi loads it from `node_modules` through its own extension loader.
The Node tests of an extension load the same compiled `dist/` files, and `tsc` reads the `dist/*.d.ts` declarations.

Exports of `@maheidem/pi-panel-kit`:

| Module | Exports |
| --- | --- |
| settings panel | `SettingsPanel`, types `PanelRow`, `PanelRowKind`, `PanelValueStyle`, `PanelSection`, `PanelShortcut`, `PanelSnapshot`, `PanelActionResult`, `PanelResult`, `SettingsPanelHost` |
| panel frame | `frameHeight`, `padToFrame`, `paginateRows`, `pageRows`, `shortcuts`, `PAGE_PREV_KEY`, `PAGE_NEXT_KEY`, type `RowPage` |
| report panel | `REPORT_PANEL_ROWS`, `reportRows`, `buildReportSnapshot`, type `ReportPanelInput` |
| secret field | `SecretField`, `SECRET_FIELD_ROWS`, `maskedCredentialCell`, type `SecretFieldHost` |
| tool card | `toolCardState`, `themed`, `renderToolCallCard`, `renderToolResultCard`, `renderToolPlainCard`, types `ToolCardTheme`, `ToolCardSeverity`, `ToolCardLineKind`, `ToolCardStateInfo`, `ToolCallCardSpec`, `ToolCardLine`, `ToolResultCardSpec` |
| format | `formatDuration`, `formatTokens`, `projectValueCell`, `formatCost`, `formatSize`, `shortModel`, `stateGlyph`, `progressBar` |
| version | `extensionVersion`, type `ExtensionVersionOptions` |
| back key | `BACK_KEY` |
| JSON store | `JsonStore`, type `JsonStoreOptions` |

Exports of `@maheidem/pi-panel-kit/testing` (plain JavaScript, for the tests of an extension):

| Export | Use |
| --- | --- |
| `runTests({ root })` | Runs each `tests/**/*.test.*` file in its own `node --test` child with an isolated `HOME`, an allowlisted environment and an outer time limit. Returns the exit code. |
| `tarballTests(root)` | Registers `node:test` cases that check the real `npm pack` file list. |
| `isolatedEnv`, `importSpecifiers`, `packedFiles`, `TEST_ENV_ALLOWLIST`, `DEFAULT_FILE_TIMEOUT_MS` | Parts of the two helpers above. |

The canonical `tests/run.mjs` of an extension:

```js
#!/usr/bin/env node
// Canonical test runner of the pi extension standard. Keep this file identical in every repo.
// It runs each tests/**/*.test.* file in its own child: isolated HOME, allowlisted env, outer timeout.
import { runTests } from "@maheidem/pi-panel-kit/testing";

process.exitCode = runTests({ root: new URL("..", import.meta.url) });
```

The canonical `tests/tarball.test.ts`:

```ts
// Checks the real npm pack file list (see @maheidem/pi-panel-kit/testing).
import { tarballTests } from "@maheidem/pi-panel-kit/testing";

await tarballTests(new URL("..", import.meta.url));
```

## Development

```bash
npm install
npm run typecheck   # builds dist/, then tsc against the pi release that runs
npm test            # builds dist/, then runs tests/run.mjs
npm pack --dry-run  # review the file list
```

## License

MIT. See `LICENSE`.
