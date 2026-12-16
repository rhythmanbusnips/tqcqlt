# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Devcontainer so the app can be opened in a Codespace with no local toolchain.
- `CODEOWNERS` naming the safety-critical surfaces, and grouped, label-driven release notes.

### Changed

- Dependabot holds back major bumps of `next`, `@next/*`, `react`, `vitest`, `eslint`,
  `eslint-plugin-react-hooks` and the Node base image. Those are migrations with their own
  verification, tracked in #13, not automated PRs.
- `npm start` now runs the standalone server emitted by `next build`, with the static assets copied
  in by a `postbuild` step. `next start` does not support `output: "standalone"`.
- The safety notice moved from the end of `LICENSE` to `NOTICE`, so the MIT licence is plain and
  machine-detectable.

## [0.1.0] - 2026-12-16

### Added

- Streaming chat UI over any OpenAI-compatible `/chat/completions` endpoint, with no AI SDK
  dependency: the route proxies SSE and re-emits newline-delimited JSON.
- The REPAIRNET diagnostic contract: Current Assessment → Safety Check → Next Step → What I
  Need From You → Sources, enforced in the system prompt and rendered as a service manual.
- Case file sidebar derived from the live transcript: device, symptom, leading hypothesis and a
  confidence meter. No authored state.
- Safety gate flag: amber when a hazard block exists, red only when the model says not to run
  the device.
- Skill calibration (novice / handy / advanced) and a tool checklist injected into the prompt.
- Photo input by attach, paste or drag-and-drop; downscaled in-browser to 1280 px JPEG and sent
  as `image_url` parts.
- Demo mode: a labelled, rule-based triage that runs with no API key.
- Markdown-to-markdown case export with nested headings, and `localStorage` persistence that
  deliberately excludes photos.
- Docker image (standalone output), CI across Node 20 and 22, CodeQL, Dependabot, issue and PR
  templates.
- 43 unit tests covering case extraction, markdown rendering and escaping, provider resolution,
  the prompt contract and demo routing.

### Fixed

- Demo triage routed `"dishwasher"` to the washing-machine branch, because the substring
  `"washer"` matched first.
- The sidebar's `empty` value modifier collided with the empty-state container class and injected
  a 42 px margin into the case file.
- The assessment block collapsed one-field-per-line output into a single run-on paragraph.
- The sidebar claimed a stop condition for any mention of the word STOP, including conditional
  ones.


---

📡 daily picks: [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
