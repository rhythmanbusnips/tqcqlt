# Security policy

## Reporting

Use [GitHub private vulnerability reporting](https://github.com/ajaybe-ops/unbin/security/advisories/new).
Do not open a public issue for a security problem, and do not paste API keys into one.

Expect an acknowledgement within a few days. This is a small project with no paid on-call,
so timelines are honest rather than contractual.

## What is in scope

| Area                  | Examples                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------- |
| **Key handling**      | A key leaking to the browser, into logs, into a case export, or into a shared link        |
| **Request forging**   | Calling `/api/chat` in a way that reaches an unintended host or model                     |
| **Content injection** | A model or an uploaded image causing script execution in the UI                           |
| **Data retention**    | Anything that stores a photo or transcript somewhere the README says it does not          |
| **Safety bypass**     | A prompt path that produces instructions to defeat an interlock, thermal fuse or HV cover |

## What is not in scope

- The model giving medically, legally or electrically wrong advice. That is a _quality_ bug:
  open a normal issue, ideally with the exact transcript.
- Damage to an appliance caused by following the app. The app is guidance, not a warranty;
  see `LICENSE` and `NOTICE`.
- Anything that requires you to already control the machine or the browser session.

## Design notes that matter for triage

- The API key is read **server-side only** (`lib/config.ts`), in a route handler. It never
  enters the client bundle. If you find it in a `.next/static` chunk, that is critical.
- The client never fetches a model endpoint directly. All model traffic goes through
  `/api/chat`, so the endpoint cannot be redirected by page script.
- Model output is rendered as React nodes, never `dangerouslySetInnerHTML`, and links are
  restricted to `http(s)`. Raw HTML from a model is escaped by construction.
- Photos live in memory as data URLs, are downscaled client-side, and are deliberately
  excluded from `localStorage` persistence.


---

📡 free trading signals — daily picks → [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
