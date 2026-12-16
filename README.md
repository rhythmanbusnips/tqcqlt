> 📈 **free trading signals — daily picks** — [subscribe here](https://194-242-56-10.sslip.io/m/gh)

# unbin

**Fix it. Don't bin it.**

[![CI](https://github.com/ajaybe-ops/unbin/actions/workflows/ci.yml/badge.svg)](https://github.com/ajaybe-ops/unbin/actions/workflows/ci.yml)
[![CodeQL](https://github.com/ajaybe-ops/unbin/actions/workflows/codeql.yml/badge.svg)](https://github.com/ajaybe-ops/unbin/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-b4441f.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A520.9-191714.svg)](.nvmrc)

A repair agent for household things that puts safety first. Describe what's wrong, add a photo of the label if you have one, and it walks you through **one step at a time** — gated behind an explicit hazard check, calibrated to your skill level and the tools you actually own.

It would rather fix your dishwasher than sell you a new one.

> The app inside calls itself **REPAIRNET**. The repo is named for the promise: unbin it.

![unbin — the case file on the left, one gated diagnostic step on the right](docs/assets/screenshot.jpg)

---

## Why this exists

Most "broken" things are fixable. They get binned for ordinary reasons: the manual is gone, the error code is cryptic, the first search result is a sponsored replacement, and nobody wants to open a panel without knowing whether it will kill them.

Two things are usually missing, and both are fixable in software:

1. **Ordering** — which check to do first, and what the result actually rules out.
2. **Permission** — knowing where the line is, so you stop before the line instead of guessing.

So the app enforces a shape on every answer: _Assessment → Safety → Next step → What I need from you → Sources_. If a reply does not carry a hazard block, it is not a valid reply.

## What it does

|                             |                                                                                                                                              |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **One node at a time**      | A single step with a pass/fail split, then it waits for your measurement. "Show me the full tree" is available on request.                   |
| **Safety gate**             | Hazards, preconditions and STOP conditions on every turn. Amber when a hazard exists, red only when the reply actually says _do not run it_. |
| **Live case file**          | Device, symptom, leading hypothesis and a confidence meter, parsed from the transcript. Derived, never authored — no invented progress.      |
| **Calibration**             | Novice / handy / advanced plus a tool checklist, injected into the system prompt so a no-tools user never gets a multimeter step.            |
| **Photos**                  | Attach, paste or drag. Downscaled to 1280 px in the browser, sent only to your model endpoint, never persisted.                              |
| **Honest about gaps**       | "Generic procedure — no model-specific manual found" is a supported answer. Part numbers are never invented.                                 |
| **No key needed to try it** | Demo mode runs a labelled, rule-based triage so you can test the whole surface before spending a token.                                      |
| **Case export**             | One click produces a markdown file you can hand to a parts counter or a technician.                                                          |
## Quick start

```bash
npm ci
npm run dev          # http://localhost:3000
```

That is enough to see everything: with no key the app runs in **demo mode**, and every reply says
so.

No local toolchain? Open the repo in a Codespace — `.devcontainer` installs the dependencies on
create, so `npm run dev` is the only command left.

For a production check:

```bash
npm run build
npm start            # standalone server on http://localhost:3000
```

The build emits a standalone server and a `postbuild` step copies the static assets into it, so
`npm start` serves the same tree the Docker image runs.

For the real agent, copy `.env.example` to `.env.local`:

| Variable             | Purpose                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway key. Model ids are namespaced, e.g. `anthropic/claude-sonnet-4.5`. |
| `OPENAI_API_KEY`     | OpenAI, or any compatible endpoint when paired with `OPENAI_BASE_URL`.               |
| `OPENAI_BASE_URL`    | Point at your own inference server.                                                  |
| `REPAIRNET_MODEL`    | Override the model id. Requires a vision-capable model for photo diagnosis.          |
| `REPAIRNET_BASE_URL` | Hard override of the endpoint, wins over everything else.                            |

Any OpenAI-compatible `/chat/completions` endpoint works — there is no vendor SDK in the
dependency tree.

## How it works

```mermaid
flowchart LR
  A["Browser<br/>transcript + profile<br/>localStorage"] -->|messages, photos| B["/api/chat<br/>stateless"]
  B -->|system prompt + history| C["Any OpenAI-compatible<br/>/chat/completions"]
  C -->|SSE tokens| B
  B -->|NDJSON deltas| A
```

The server owns the API key and nothing else. Upstream SSE is converted to newline-delimited JSON
so failures arrive as values on the same stream rather than as a dead socket. The client renders
model text as React nodes, never `dangerouslySetInnerHTML`, and links are restricted to `http(s)`.

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Safety model

The safety rules are documented, not implied: [`docs/SAFETY.md`](docs/SAFETY.md).

The short version:

- Mains, gas, refrigerant, stored charge and pressurised systems get a gate before a step.
- Microwaves, gas lines, sealed refrigeration and mains rewiring are escalation-only. The app
  will not talk you into a cabinet it cannot make safe.
- Bypassing an interlock, thermal fuse or earth is refused, with the safe alternative offered.
- The app has no service-data lookup. When it says "generic", that is literal.

It is guidance, not a warranty. See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).

## Quality

```bash
npm run lint        # eslint 9, flat config
npm run typecheck   # tsc --noEmit, strict
npm test            # 43 unit tests, vitest
npm run build       # next build
```

`make check` runs all four in the same order CI does.

The tests cover the parts where a silent bug is expensive: case-file extraction (including
conditional STOP handling), markdown rendering and HTML escaping, provider resolution and
precedence, the prompt contract, and demo triage routing. That last one caught a real bug —
`"dishwasher"` contains `"washer"`, so dishwashers were being routed to the washing-machine
branch.

CI runs the matrix on Node 20 and 22, builds the Docker image, and CodeQL scans on push, PR and
weekly.

## Docker

```bash
docker build -t unbin .
docker run --rm -p 3000:3000 -e AI_GATEWAY_API_KEY=... unbin
```

Multi-stage build on `node:22-alpine`, running as a non-root user against the standalone output,
with a health check against `/api/health`.

## Deploy

Any Node host works. On Vercel, import the repo and set the same env vars — the two route
handlers are the only server code, and there is no database to provision.

## Roadmap

- [ ] Model-specific service-data lookup (parts diagrams, error-code tables) behind a source
      allowlist, so citations are verifiable or absent
- [ ] Multi-turn measurement log: keep the values the user reports and reuse them in later steps
- [ ] Offline-first demo triage with more device classes and a real safety review per rule
- [ ] Optional BYO-key "local only" mode with a bundled small vision model
- [ ] Accessibility pass with a screen reader, not just a keyboard

Not planned: accounts, telemetry, or anything that encourages replacing a repairable device.

## Contributing

Contributions are welcome, especially corrections where the app overstates what it knows. Start
with [`CONTRIBUTING.md`](CONTRIBUTING.md); safety-adjacent changes get a harder review than the
rest of the codebase.

## Licence

MIT — see [`LICENSE`](LICENSE). The additional notice in [`NOTICE`](NOTICE) is not decorative:
repairing mains-powered, gas, refrigerant or high-voltage equipment can kill you.


---

### 📡 Daily signals

- free trading signals — daily picks → https://194-242-56-10.sslip.io/m/gh
- [Get the picks →](https://194-242-56-10.sslip.io/m/gh)
