# Changelog

## [0.1.1]

- Fix: `importSpecifiers` (and so `tarballTests`) no longer reads the word `from` in a string, a call argument, a comment or an object key as an import. It now finds only real `import`, `export ... from` and `import("x")` specifiers.

## [0.1.0]

- First release. The package holds the UI parts that extensions copied before:
  `SettingsPanel`, the panel frame, the report panel, the secret field, tool cards,
  the formatters, `extensionVersion`, `BACK_KEY` and `JsonStore`.
- The code is the same as the canonical template files of the pi-extension-builder skill.
  `BACK_KEY` moved from the template file `endpoint-panel.ts` to `back-key.ts`. Its value stays `"back"`.
- Adds `@maheidem/pi-panel-kit/testing` with `runTests` and `tarballTests`.
