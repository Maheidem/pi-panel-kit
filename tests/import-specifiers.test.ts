/** importSpecifiers: only real module specifiers match (0.1.1 fix). */
import test from "node:test";
import * as assert from "node:assert/strict";
import { importSpecifiers } from "@maheidem/pi-panel-kit/testing";

const specs = (source: string) => importSpecifiers(source).sort();

test("importSpecifiers: the word from in strings, call arguments, comments and keys does not match", () => {
	const source = [
		`const a = "cfg:from" + 'status:from';`,
		`const b = flag(rest, "from");`,
		`const c = { from: "x" };`,
		`// import a from "comment-line"`,
		`/* export * from "comment-block" */`,
		`const d = \`import x from "y"\`;`,
		`const e = 'import z from "w"';`,
		`const f = /["']from["']/g;`,
		`obj.import("not-a-module");`,
	].join("\n");
	assert.deepEqual(specs(source), []);
});

test("importSpecifiers: static, type, side-effect and re-export forms match", () => {
	const source = [
		`import a from "a";`,
		`import type { A } from "type-only";`,
		`import * as ns from 'star';`,
		`import d, { e as f } from "mixed";`,
		`import "side-effect";`,
		`export * from "export-star";`,
		`export * as all from "export-star-as";`,
		`export { a } from "export-named";`,
		`export type { T } from "export-type";`,
	].join("\n");
	assert.deepEqual(specs(source), [
		"a", "export-named", "export-star", "export-star-as", "export-type", "mixed", "side-effect", "star", "type-only",
	]);
});

test("importSpecifiers: multi-line import and export lists match", () => {
	const source = `import {\n a,\n b\n} from "multi";\nexport {\n\tc,\n\td as e,\n} from "multi-export";\n`;
	assert.deepEqual(specs(source), ["multi", "multi-export"]);
});

test("importSpecifiers: dynamic import matches", () => {
	const source = `const m = await import("dyn");\nconst n = await import( 'dyn2', { with: { type: "json" } } );\nconst p = import(variable);`;
	assert.deepEqual(specs(source), ["dyn", "dyn2"]);
});

test("importSpecifiers: a real import after a string with quotes and a regex literal still matches", () => {
	const source = `const q = "it's \\"quoted\\"";\nconst r = /\\/\\*["']/;\nfunction g() { return /["'\`]from/; }\nimport x from "after";\n`;
	assert.deepEqual(specs(source), ["after"]);
});
