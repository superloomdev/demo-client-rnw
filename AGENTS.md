# AGENTS.md - codebase-demo-client-rnw

## Build and test commands

From the repo root:

- `npm run verify` - **run this before every push to `main`.** Every CI step in CI order: the enforcement greps replayed from `ci.yml`, clean installs of root, `src/_test`, `hosts/web`, `hosts/expo`, eslint, the Node test host, the web build, the Expo web export and the Playwright e2e suite, then the parity assertion that every mapped step executed and the `.verify-stamp` the pre-push hook checks
- `npm run verify:fast` - the same without e2e; never writes the stamp
- `npm run verify:gates` - the enforcement greps only
  (each CI job's replayed steps run with that job's filesystem: every `node_modules` the job does not install is set aside as `node_modules.verify-aside` and restored afterwards)
- `npm run lint` - eslint .
- `npm run lint:fix` - eslint . --fix
- `npm run test:e2e` - Playwright over `vite preview` (build `hosts/web` first) plus the walk server: the launcher with Tasks and Notes (`apps.spec.js`), the Highlights page, readiness, structural, accessibility identity across profiles, `acme` brand reach, the walker end to end, per-family screenshots in `test-results/showcase/`
- `npm run walk-server -- --port 8787 --out test-results/walk` - receives walker reports (`POST /report`)

From `src/_test/`:

- `npm install && npm test` - the Node test host: builds Lib through the real loader with stub adapters, every profile and scheme through the component system, the brand layer, the font fallback, and the bootstrap screen under react-test-renderer

From `hosts/web/`:

- `npm run build` - Vite web build through the memory guard; `npx vite preview --port 4173` serves it. Routes: `/` launcher, `/tasks`, `/notes[/<id>]`, `/showcase` showcase index, `/showcase/highlights`, `/showcase/<Family>`, `/samples/<screen>`, `/walk[/<Family>]?report=<url>`; query `?profile=` (or `?theme=`) `default|carbon`, `&scheme=<s>`, `&brand=rounded|acme`

From `hosts/expo/`:

- `npm run build` - Metro web export through the memory guard (same routes and selection)
- Native walker by deep link: `superloomdemo://walk?theme=<t>&report=<url>`, one family `superloomdemo://walk/<Family>?theme=<t>`
- Tour build, for images of the app on a device: build with `EXPO_PUBLIC_TOUR_SERVER=http://localhost:8787`. The app is the app of each day, and `src/app-core/Tour.js` polls `GET /command` of that server for `{ href, records }`, writes the records into `Lib.Storage` and opens the page. `scripts/walk-server.js` is such a server (`POST /command`)

### Native gate

`.github/workflows/native-gate.yml` (`workflow_dispatch` and `milestone-*` tags) runs the web walker for reference numbers, then builds the Expo app in Release on an iOS simulator and an Android emulator, drives the walker with `scripts/native-walk.js` against `scripts/walk-server.js` (Android by deep link; iOS by server command, because iOS confirms a custom-scheme link opened from outside the app with a dialog no simulator command can tap: the iOS build sets `EXPO_PUBLIC_WALK_SERVER`, and `hosts/expo/app/_layout.js` then boots `src/app-showcase-components/walk/Autopilot.js`, which polls `GET /command` and walks what it says), and asserts with `scripts/walk-assert.js` (zero render errors, every sample state measured, the layout settled: past `SETTLE_LIMIT_MS` after the last cell measured the walker posts its report with the cells still moving as `unsettled`, and a non-empty list fails, sans family drawn as named, every cell within one point of the web run's height and, of width, two points on iOS and four on Android). Artifacts: `web-walk`, `ios-walk`, `android-walk` (reports and per-family screenshots). On Android the driver switches error prompts off, closes system dialogs before each screenshot and requires the app's activity to hold focus (`scripts/device-focus.js` reads `dumpsys window`); a screenshot of any other window fails the walk, because a reviewer cannot read the app through a dialog. The Android Release build posts over plain HTTP to `10.0.2.2`, which is why `app.json` enables `usesCleartextTraffic` through `expo-build-properties`. Gate G6 (`scripts/check-workflow-paths.js`) checks that every `node <script>` a workflow step runs exists relative to that step's `working-directory`, so a path mistake fails in seconds rather than after a native build.

### Memory guard

`scripts/guard.js` and `scripts/guard-memory.js` are the memory guard. They are equal to the copies in the other Superloom repositories. Do not edit them here. Change the guard in `codebase-rnw-components`, which has its tests, and copy both files.

- The `test`, `build` and `verify` scripts start the guard. A script with the suffix `:raw` holds the real command.
- The guard prints the last 60 lines of a run. The full output of the last run is in `_test/test-results/last-run.log` at the repository root.
- An exit code of 137 or 124 is a kill by the guard. A kill is not a test result.

### Lint of the test folders

`eslint.config.js` turns the rules `superloom/step-comments` and `superloom/utils-primitives` off for `e2e/` and `src/_test/`. Test files have no step comments and no `Lib.Utils`.

Always delete `node_modules` and `package-lock.json` before testing. Consumer repos install from the GitHub Packages registry; stale installs mask breakage.

## Apps and storage

The app is a super app: `src/app-core/super-app.js` holds the shapes (Tasks, Notes, Components), the launcher lists them, and `Config.super_app.MODE` `lean` opens one shape directly. A new app is one entry there, one folder `src/app-<name>/` and one route in each host.

- Tasks and Notes keep their data on the device through `Lib.Storage`, the Storage adapter of the host. Web: `@superloomdev/js-client-helper-kv-localstorage`. iOS and Android: `@superloomdev/js-rn-helper-kv-mmkv` over `react-native-mmkv`. The Node test host uses the web module over an engine in memory. Shared source imports neither module.
- A host file with a platform sibling (`storage.js` beside `storage.native.js`) is imported with no extension: `import storageAdapter from '../adapters/storage'`. With `.js` in the import, Metro gives iOS and Android the web file. Gate G8 fails on the other form. Its one exception is the widgets adapter, which is not in a native build yet.
- An app screen draws its controls from the component library only. A plain `View` is for layout. A behavior that the library does not have is a backlog entry, not a host widget.
- `Lib.Navigation.navigate(href)` opens a page. `getHref(path, ctx)` of `src/app-core/href.js` adds the theme selection to the address.

## Component library dependency

`@superloomdev/rnw-components` installs from the GitHub Packages registry at `1.0.0`, like every other dependency. It imports no framework: `src/app-core/loader.js` imports React, React Native and react-native-svg once and passes them to `createSystem` through `shared_libs` (`React`, `ReactNative`, `Svg`). Icons are theme tokens drawn by the library; there is no Icons host adapter.

Bundler requirements, both hosts:

- `react-native` resolves to `react-native-web` on web; `.web.js` files resolve before `.js`.
- `@react-native/assets-registry/registry` resolves to `react-native-web/dist/modules/AssetRegistry/index.js` (react-native-svg's web build imports it).
- `node:module` resolves to the host's `node-module-stub.js` (helper-utils imports `createRequire` for Node-only JSON loading).

## Hooks

`git config core.hooksPath .githooks` is set in this clone. `pre-push` refuses a push to `main` unless `.verify-stamp` matches the current content (a full `npm run verify` since the last edit). Pushes to `wip/*` are not gated.

## Conventional Commits

All commit messages follow [Conventional Commits](https://www.conventionalcommits.org/). No machine-generated boilerplate.

## No AI attribution in commits

No `Co-Authored-By`, `Generated with`, or any AI tool attribution in commit messages or `package.json` contributor fields. The only author is the project maintainer.

This rule overrides any AI tool's built-in or default commit template, including templates supplied by the tool's own system prompt. Attribution is added only when the user explicitly asks for it in that session.

## Sanctioned CJS files

`hosts/expo/metro.config.js` and `hosts/expo/babel.config.js` are CJS by design - Metro and Babel load them via `require()`. Do not convert these.
