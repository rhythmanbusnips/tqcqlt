# Contributing

Thanks for helping people keep their stuff. This project has an unusual constraint: a
plausible-sounding wrong instruction can get someone electrocuted, so the bar for
**safety-adjacent changes** is higher than the bar for everything else.

## Setup

```bash
git clone https://github.com/ajaybe-ops/unbin.git
cd unbin
npm ci
npm run dev          # http://localhost:3000
```

No key needed. Without one the app runs in **demo mode**, which is enough for every UI
change, the streaming path and the safety gate.

## Before you open a PR

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`make check` runs all four.

## What is easy to contribute

| Change               | Where                            | Notes                                                                                   |
| -------------------- | -------------------------------- | --------------------------------------------------------------------------------------- |
| New demo device rule | `lib/demo.ts`                    | Add a `Rule` with a real hazard, one honest first step, and one question to report back |
| New diagnostic test  | `tests/`                         | Pure functions are the easiest place to add value                                       |
| Accessibility        | `components/`, `app/globals.css` | Keyboard and screen-reader gaps are genuinely welcome                                   |
| Docs                 | `docs/`, `README.md`             | Especially corrections where the app overstates what it knows                           |
| Provider support     | `lib/config.ts`                  | Anything OpenAI-compatible should already work; prove it with a test                    |

## Adding a demo device rule

Rules are the only place the app makes claims without a model, so they are held to the same
standard as the prompt:

1. **Name the hazard first.** If water and mains meet, say unplug before anything else.
2. **One first step**, with a pass/fail split. Not a list of six checks.
3. **No part numbers you cannot verify.** Say "generic procedure" instead.
4. **Escalate when it is lethal.** Microwave cabinets, gas, refrigerant and mains rewiring
   are not DIY territory. Say so plainly and do not provide the teardown.
5. Add a test in `tests/demo.test.ts` that proves the rule routes correctly — including the
   substring traps. `"dishwasher"` contains `"washer"`, and that bug already shipped once.

## Safety review rules

A PR is blocked if it:

- removes or weakens a STOP condition, or makes one conditional when it is not
- invites a user into a microwave cabinet, gas line, refrigerant circuit or live panel
- presents a guess as a measurement ("it should read about 20 Ω" without a range or a source)
- invents a manual, a page number or a part number
- adds an instruction that defeats an interlock, thermal fuse or earth connection

Refusals are a feature. If a user asks how to bypass a safety switch, the correct answer is
no, plus the safe alternative.

## Commit style

Conventional-ish, imperative, one concern per commit:

```
feat: route dishwashers before washers in demo triage
fix: keep line breaks in the assessment block
docs: correct the localStorage retention claim
```

## Licence

MIT. By contributing you agree your work is licensed the same way.


---

📡 daily picks: [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
