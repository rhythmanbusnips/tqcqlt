# Architecture

## Shape

```
browser                    server (route handlers)          model endpoint
────────────────────────────────────────────────────────────────────────────
RepairNet.tsx  ──POST /api/chat──▶  route.ts  ──POST /chat/completions──▶  any
  messages, profile,                 system prompt +                    OpenAI-
  downscaled photos                  history + images                   compatible
        ▲                                │
        └──── NDJSON {t:delta|error|done}◀┘   (SSE in, NDJSON out)
```

There is no database, no queue and no server state. A case lives in the browser; the server is
a stateless translator between two streaming formats.

## Why there is no AI SDK

The app needs four things: a system prompt, a history, optional image parts, and token deltas.
That is the whole surface area. Speaking the OpenAI-compatible protocol directly keeps the
dependency tree at `next` + `react` + `react-dom`, makes any compatible endpoint work without an
adapter, and means the streaming behaviour can be tested without mocking a vendor SDK.

The cost is owning the parser, which is ~60 lines in `app/api/chat/route.ts`.

## The wire protocol

Upstream sends Server-Sent Events:

```
data: {"choices":[{"delta":{"content":"## Current"}}]}
data: [DONE]
```

The route converts each frame into one JSON object per line:

```
{"t":"delta","v":"## Current"}
{"t":"done"}
```

Rules the client relies on:

- **NDJSON, not SSE.** One object per line, no `data:` prefix, no event buffering. The browser
  splits on `\n` and ignores partial trailing lines until the next chunk arrives.
- **Errors are values.** A provider failure arrives as `{"t":"error","m":"..."}` on the same
  stream, so a mid-stream failure does not have to be distinguished from a transport failure.
- **`done` is explicit.** The client trusts the terminator rather than the socket closing.
- **Partial lines survive.** The transform buffers the trailing fragment between reads, so a
  delta split across TCP packets is not dropped.

## Trust boundaries

| Boundary          | Rule                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Client → route    | Message roles and lengths are validated; the last message must be from the user; at most 4 images per message and 14 messages of history are forwarded. |
| Route → provider  | The API key exists only here. The base URL comes from env, never from the request.                                                                      |
| Provider → client | Model text is rendered as React nodes. No `dangerouslySetInnerHTML`, links restricted to `http(s)`.                                                     |
| Photos            | Downscaled in-browser to 1280 px JPEG, held in memory, excluded from persistence, sent only to the configured endpoint.                                 |

## State

`RepairNet.tsx` holds the transcript, the profile and the in-flight stream. Everything else is
derived:

- **Case file** — `lib/extract.ts` parses the last assistant message. If the contract is missing,
  it degrades to prose instead of showing nothing.
- **Banner state** — amber when a `Safety Check` block exists, red only on an explicit
  do-not-run instruction.
- **Persistence** — transcript and profile only, keyed `repairnet.case.v1` and
  `repairnet.profile.v1`. Photos are dropped on save by design.

## Extension points

| Want to change             | Touch                                                         |
| -------------------------- | ------------------------------------------------------------- |
| How the agent behaves      | `lib/prompt.ts` (single source of truth, shared by the route) |
| Demo coverage              | `lib/demo.ts` rules + `tests/demo.test.ts`                    |
| Provider or model defaults | `lib/config.ts` + `tests/config.test.ts`                      |
| What the sidebar shows     | `lib/extract.ts` + `components/Sidebar.tsx`                   |
| Markdown capabilities      | `components/Markdown.tsx` + `tests/markdown.test.tsx`         |

## Failure modes considered

- **No key** → demo stream, labelled in the UI and in the reply itself.
- **Bad key** → 502 with the provider's message plus a short hint, delivered as a stream event so
  the UI can show it inline.
- **Stream dies mid-answer** → the partial text is kept and annotated; the case is still saved.
- **User stops** → abort propagates to the upstream request; the partial reply is marked stopped.
- **Storage full** → writes are wrapped and ignored; the session keeps working in memory.


---

📡 free trading signals — daily picks → [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
