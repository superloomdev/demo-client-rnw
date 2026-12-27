# demo-client-rnw

The proving ground for the generic Superloom React Native Web component library: one shared app source (`src/`) rendered by two hosts - Vite for web (`hosts/web/`) and Expo with Metro for web, iOS and Android (`hosts/expo/`) - under every template the library supports, with sparse brand layers on top.

## Layout

| Path | Holds |
|---|---|
| `src/app-core/` | The loader (the one place frameworks and helpers are imported), the Lib and theme contexts, config, the shape registry of the super app, the scene, the app header and the theme bar |
| `src/app-launcher/` | The launcher: one card for each app |
| `src/app-tasks/`, `src/app-notes/` | Two small apps that keep their data on the device through `Lib.Storage` |
| `src/app-showcase-components/` | The showcase (index, Highlights, one page per family), the sample screens and the walker |
| `src/themes/` | Building the component system from a built theme; brand layers |
| `src/fonts/` | The font manifest over the host's font adapter |
| `src/_test/` | The Node test host |
| `e2e/` | Playwright suites against the web build |
| `scripts/` | `verify.js` (local CI parity), `ci-census.js`, `walk-server.js` |
| `hosts/web/`, `hosts/expo/` | Host entries, bundler config and the host adapters (Navigation, Fonts, Storage, and Widgets on native) |

## Selecting a theme

Both hosts read `?profile=default|carbon`, `&scheme=<name>` (a scheme of that profile, first by default) and `&brand=<name>` (a key of `src/themes/brand-layers.js`: `rounded`, `acme`).

## Commands

See `AGENTS.md`.
