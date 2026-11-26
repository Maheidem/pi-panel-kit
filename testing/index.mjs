/**
 * @maheidem/pi-panel-kit/testing — the shared test runner and tarball check.
 *
 * Every pi extension repo keeps two small files that call these helpers:
 *   tests/run.mjs          → runTests()
 *   tests/tarball.test.ts  → tarballTests()
 *
 * Plain JavaScript on purpose: Node does not strip TypeScript types in files
 * under node_modules, so a helper that consumers import from there must be JS.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { builtinModules } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** Environment variables that a test child process receives. All others are removed. */
export const TEST_ENV_ALLOWLIST = Object.freeze([
  "PATH",
  "TMPDIR",
  "TEMP",
  "TMP",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "TERM",
  "TZ",
  "USER",
  "LOGNAME",
  "SHELL",
  "CI",
]);

/** Default time limit for one test file, in milliseconds. */
export const DEFAULT_FILE_TIMEOUT_MS = 300_000;

const TEST_FILE = /\.test\.(ts|mts|mjs|js)$/;

function toPath(root) {
  return root instanceof URL ? fileURLToPath(root) : resolve(String(root));
}

function findTests(directory) {
  const found = [];
  let entries = [];
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...findTests(full));
    else if (entry.isFile() && TEST_FILE.test(entry.name)) found.push(full);
  }
  return found.sort();
}

/** Build the environment of one test child: allowlisted variables plus an isolated HOME. */
export function isolatedEnv(home, source = process.env) {
  const env = {};
  for (const key of TEST_ENV_ALLOWLIST) if (source[key] !== undefined) env[key] = source[key];
  env.HOME = home;
  env.USERPROFILE = home;
  env.NODE_NO_WARNINGS = "1";
  return env;
}

/**
 * Run every `tests/**\/*.test.{ts,mts,mjs,js}` file of a package.
 *
 * Each file runs in its own `node --test` child, one after another, with:
 *   - a new temporary HOME that is deleted after the file,
 *   - only the allowlisted environment variables (no PI_*, OMLX_* or tokens),
 *   - an outer time limit (SIGKILL when the limit is reached).
 *
 * Extra command-line arguments become `--test-name-pattern` filters.
 * The limit per file is `PI_PANEL_KIT_TEST_TIMEOUT_MS` or 300000 ms.
 *
 * @param {{ root: string | URL, argv?: string[] }} options
 * @returns {number} the exit code: 0 when every file passed
 */
export function runTests({ root, argv = process.argv.slice(2) }) {
  const packageRoot = toPath(root);
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 18)) {
    console.error(`Node ${process.versions.node} cannot run .ts tests without flags. Use Node >= 22.18.`);
    return 1;
  }
  const files = findTests(join(packageRoot, "tests"));
  if (files.length === 0) {
    console.error(`No test files found under ${join(packageRoot, "tests")}.`);
    return 1;
  }
  const timeout = Number(process.env.PI_PANEL_KIT_TEST_TIMEOUT_MS) || DEFAULT_FILE_TIMEOUT_MS;
  const filters = argv.flatMap((pattern) => ["--test-name-pattern", pattern]);
  const failed = [];
  for (const file of files) {
    const name = relative(packageRoot, file);
    const home = mkdtempSync(join(tmpdir(), "pi-test-home-"));
    try {
      const result = spawnSync(process.execPath, ["--test", "--test-concurrency=1", ...filters, file], {
        cwd: packageRoot,
        env: isolatedEnv(home),
        stdio: "inherit",
        timeout,
        killSignal: "SIGKILL",
      });
      if (result.error?.code === "ETIMEDOUT" || result.signal === "SIGKILL") {
        console.error(`TIMEOUT ${name} (limit ${timeout} ms)`);
        failed.push(name);
      } else if (result.error) {
        console.error(`ERROR ${name}: ${result.error.message}`);
        failed.push(name);
      } else if (result.status !== 0) {
        failed.push(name);
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
  console.log(`\n${files.length - failed.length}/${files.length} test files passed.`);
  if (failed.length) console.error(`Failed: ${failed.join(", ")}`);
  return failed.length ? 1 : 0;
}

const HOST_PACKAGES = new Set([
  "@earendil-works/pi-ai",
  "@earendil-works/pi-agent-core",
  "@earendil-works/pi-coding-agent",
  "@earendil-works/pi-tui",
  "typebox",
]);

function packageName(specifier) {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

/**
 * Module specifiers that a source file imports or re-exports:
 * `import ... from "x"` (also `import type`, multi-line lists), `import "x"`,
 * `export ... from "x"` and `import("x")` with a string literal argument.
 *
 * Method: a masked copy of the source replaces comments with spaces and the body
 * of each string, template and regex literal with spaces (quotes stay). The
 * patterns run on the masked copy, so the word `from` or `import` inside a string,
 * a template, a regex or a comment does not match. Each specifier is then read
 * from the original source at the same offset.
 *
 * Known limits (no parser): a `/` after `)` is read as division, so a regex
 * literal directly after `)` (for example `if (x) /re/.test(y)`) can mask wrong;
 * `${...}` code inside a template is masked too, so an import there is not found.
 */
export function importSpecifiers(source) {
  const masked = maskLiterals(source);
  const specifiers = new Set();
  const patterns = [
    // import a from "x" | import type { A } from "x" | export * as n from "x" | export { a } from "x"
    /(?<![\w$.])(?:import|export)(?:\s+type)?[\s\w$,{}*]*?[\s}*]from\s*(["'])( *)\1/g,
    // import "x"
    /(?<![\w$.])import\s*(["'])( *)\1/g,
    // import("x") | import("x", { with: ... })
    /(?<![\w$.])import\s*\(\s*(["'])( *)\1\s*[,)]/g,
  ];
  for (const pattern of patterns) {
    for (const match of masked.matchAll(pattern)) {
      const start = match.index + match[0].lastIndexOf(match[1] + match[2] + match[1]) + 1;
      const specifier = source.slice(start, start + match[2].length);
      if (specifier) specifiers.add(specifier);
    }
  }
  return [...specifiers];
}

const REGEX_KEYWORD = /(?<![\w$.])(?:return|typeof|case|throw|yield|await|void|delete|in|of)\s*$/;

/** Copy of `source` with the same length: comments and literal bodies become spaces. */
function maskLiterals(source) {
  const out = source.split("");
  const blank = (from, to) => {
    for (let k = from; k < to; k++) if (out[k] !== "\n") out[k] = " ";
  };
  let i = 0;
  let previous = ""; // last code character that is not white space
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];
    if (char === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const stop = end < 0 ? source.length : end;
      blank(i, stop);
      i = stop;
    } else if (char === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end < 0 ? source.length : end + 2;
      blank(i, stop);
      i = stop;
    } else if (char === '"' || char === "'" || char === "`") {
      let j = i + 1;
      while (j < source.length && source[j] !== char && !(char !== "`" && source[j] === "\n")) j += source[j] === "\\" ? 2 : 1;
      blank(i + 1, Math.min(j, source.length));
      i = j + 1;
      previous = char;
    } else if (char === "/" && (previous === "" || /[(,=:[!&|?{};+\-*%<>~^]/.test(previous) || REGEX_KEYWORD.test(source.slice(Math.max(0, i - 12), i)))) {
      let j = i + 1;
      let inClass = false;
      while (j < source.length && source[j] !== "\n" && (inClass || source[j] !== "/")) {
        if (source[j] === "\\") j++;
        else if (source[j] === "[") inClass = true;
        else if (source[j] === "]") inClass = false;
        j++;
      }
      blank(i + 1, Math.min(j, source.length));
      i = j + 1;
      previous = "/";
    } else {
      if (!/\s/.test(char)) previous = char;
      i++;
    }
  }
  return out.join("");
}

/** The file list of `npm pack --dry-run`, without lifecycle scripts. */
export function packedFiles(root) {
  const packageRoot = toPath(root);
  const result = spawnSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
    cwd: packageRoot,
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(`npm pack --dry-run failed: ${result.stderr}`);
  const [report] = JSON.parse(result.stdout);
  return report.files.map((file) => file.path.split("/").join(sep));
}

/**
 * Register node:test cases that check the real `npm pack` file list:
 *   1. package.json, README.md, CHANGELOG.md and LICENSE are packed;
 *   2. each `pi` manifest path (extensions, skills, prompts, themes) is packed;
 *   3. each relative import of a packed code file resolves to a packed file;
 *   4. each bare import is a Node built-in or a declared dependency or peer;
 *   5. host packages (pi-ai, pi-agent-core, pi-coding-agent, pi-tui, typebox)
 *      are peers, never `dependencies`.
 *
 * @param {string | URL} root the package root
 */
export async function tarballTests(root) {
  const { default: test } = await import("node:test");
  const assert = await import("node:assert/strict");
  const packageRoot = toPath(root);
  const pkg = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));
  const files = packedFiles(packageRoot);
  const packed = new Set(files);
  const code = files.filter((file) => /\.(ts|mts|js|mjs)$/.test(file) && !file.endsWith(".d.ts"));

  test("tarball: package.json, README.md, CHANGELOG.md and LICENSE are packed", () => {
    for (const required of ["package.json", "README.md", "CHANGELOG.md", "LICENSE"]) {
      assert.ok(packed.has(required), `${required} is not in the npm pack file list`);
    }
  });

  test("tarball: every pi manifest path is packed", () => {
    const manifest = pkg.pi ?? {};
    for (const key of ["extensions", "skills", "prompts", "themes"]) {
      for (const entry of manifest[key] ?? []) {
        const path = relative(packageRoot, resolve(packageRoot, entry));
        const ok = packed.has(path) || files.some((file) => file.startsWith(`${path}${sep}`));
        assert.ok(ok, `pi.${key} entry ${entry} is not packed`);
      }
    }
  });

  test("tarball: every relative import resolves to a packed file", () => {
    const failures = [];
    for (const file of code) {
      const source = readFileSync(join(packageRoot, file), "utf8");
      for (const specifier of importSpecifiers(source)) {
        if (!specifier.startsWith(".")) continue;
        const base = relative(packageRoot, resolve(packageRoot, dirname(file), specifier));
        const candidates = [base, `${base}.ts`, `${base}.js`, join(base, "index.ts"), join(base, "index.js")];
        if (!candidates.some((candidate) => packed.has(candidate))) failures.push(`${file}: ${specifier}`);
      }
    }
    assert.deepEqual(failures, []);
  });

  test("tarball: every bare import is a built-in, a dependency or a peer", () => {
    const declared = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}),
      ...Object.keys(pkg.optionalDependencies ?? {}),
      pkg.name,
    ]);
    const builtins = new Set(builtinModules);
    const failures = [];
    for (const file of code) {
      const source = readFileSync(join(packageRoot, file), "utf8");
      for (const specifier of importSpecifiers(source)) {
        if (specifier.startsWith(".") || specifier.startsWith("node:") || builtins.has(specifier)) continue;
        if (!declared.has(packageName(specifier))) failures.push(`${file}: ${specifier}`);
      }
    }
    assert.deepEqual(failures, []);
  });

  test("tarball: host packages are peers, not dependencies", () => {
    const wrong = Object.keys(pkg.dependencies ?? {}).filter((name) => HOST_PACKAGES.has(name));
    assert.deepEqual(wrong, []);
  });
}

