# AGENTS.md — @maheidem/pi-panel-kit

This repo is the shared UI library of the pi extensions in `~/Documents/dev/libs/`.
It is a library, not a pi extension. Do not add a `pi` key to `package.json`.

## Rules for a change

- Change a component here only. Extensions import the kit; they keep no copy.
- Keep the public API compatible in a minor or patch release. A removed or changed export needs a major release.
- Keep `testing/` as plain JavaScript. Node does not strip TypeScript types under `node_modules`.
- Keep `@earendil-works/*` packages as peers with `"*"`. The devDependencies pin the pi release that runs.
- Put all tests in `tests/`. `npm test` builds `dist/` and runs `tests/run.mjs`. It never starts a live pi.
- `.planning/` stays out of git.

## Release steps

1. Run `npm run typecheck` and `npm test`.
2. Run `npm version <minor|patch> --no-git-tag-version` and add a `## [x.y.z]` section to `CHANGELOG.md`.
3. Commit, then tag `vX.Y.Z`.
4. The owner pushes and runs `npm publish` with the OTP.
5. Each extension that needs the change updates its `^x.y.z` range and makes its own release.
