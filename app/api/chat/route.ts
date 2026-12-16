import { NextRequest } from "next/server";
import { resolveConfig } from "@/lib/config";
import { buildSystemPrompt } from "@/lib/prompt";
import { demoReply } from "@/lib/demo";
import type { Profile } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
  attachments?: { dataUrl: string }[];
}

const MAX_MESSAGES = 40;
const HISTORY_WINDOW = 14;
const MAX_IMAGES_PER_MESSAGE = 4;
const encoder = new TextEncoder();

const HEADERS = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  "X-Accel-Buffering": "no",
} as const;

function line(obj: unknown): Uint8Array {
  return encoder.encode(JSON.stringify(obj) + "\n");
}

function fail(message: string, status = 400): Response {
  return new Response(JSON.stringify({ t: "error", m: message }) + "\n", {
    status,
    headers: HEADERS,
  });
}

/** Turn one incoming message into an OpenAI-compatible message. */
function toUpstream(m: IncomingMessage) {
  const images = (m.attachments ?? [])
    .filter((a) => typeof a?.dataUrl === "string" && a.dataUrl.startsWith("data:image/"))
    .slice(0, MAX_IMAGES_PER_MESSAGE);

  if (m.role === "user" && images.length) {
    return {
      role: "user",
      content: [
        { type: "text", text: m.content || "See attached photo(s) of the device." },
        ...images.map((a) => ({ type: "image_url", image_url: { url: a.dataUrl } })),
      ],
    };
  }

  return { role: m.role, content: m.content };
}

/** Extract the text delta from an OpenAI-style streaming chunk. */
function deltaOf(chunk: any): string {
  const choice = chunk?.choices?.[0];
  if (!choice) return "";
  const delta = choice.delta ?? choice.message;
  if (!delta) return "";
  if (typeof delta.content === "string") return delta.content;
  if (Array.isArray(delta.content)) {
    return delta.content.map((p: any) => (typeof p?.text === "string" ? p.text : "")).join("");
  }
  return "";
}

/** Upstream SSE -> newline-delimited JSON for the browser. */
function transform(
  upstream: ReadableStream<Uint8Array>,
  signal: AbortSignal,
): ReadableStream<Uint8Array> {
  const reader = upstream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            if (buffer.trim()) handleLine(buffer, controller);
            controller.enqueue(line({ t: "done" }));
            controller.close();
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split(/\r?\n/);
          buffer = parts.pop() ?? "";

          let emitted = false;
          for (const part of parts) {
            if (handleLine(part, controller)) emitted = true;
          }
          if (emitted) return;
        }
      } catch {
        if (signal.aborted) {
          try {
            controller.close();
          } catch {
            /* already closed */
          }
          return;
        }
        controller.enqueue(
          line({ t: "error", m: "The model stream broke off. Try again — your case is saved." }),
        );
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      void reader.cancel();
    },
  });
}

function handleLine(raw: string, controller: ReadableStreamDefaultController<Uint8Array>): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith(":")) return false;
  if (!trimmed.startsWith("data:")) return false;

  const data = trimmed.slice(5).trim();
  if (data === "[DONE]") return false;

  try {
    const chunk = JSON.parse(data);
    if (chunk?.error) {
      controller.enqueue(line({ t: "error", m: chunk.error.message ?? "Model error." }));
      return true;
    }
    const text = deltaOf(chunk);
    if (text) {
      controller.enqueue(line({ t: "delta", v: text }));
      return true;
    }
  } catch {
    /* partial or keep-alive frame — ignore */
  }
  return false;
}

function demoStream(text: string): Response {
  let i = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (i >= text.length) {
        controller.enqueue(line({ t: "done" }));
        controller.close();
        return;
      }
      const size = 18 + Math.floor(Math.random() * 22);
      const slice = text.slice(i, i + size);
      i += size;
      controller.enqueue(line({ t: "delta", v: slice }));
      await new Promise((r) => setTimeout(r, 12));
    },
  });
  return new Response(stream, { headers: HEADERS });
}

export async function POST(req: NextRequest) {
  const config = resolveConfig();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return fail("Could not read the request.");
  }

  const incoming: IncomingMessage[] = Array.isArray(body?.messages) ? body.messages : [];
  const messages = incoming
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.length <= 20_000,
    )
    .slice(-MAX_MESSAGES);

  if (messages.length === 0) return fail("No messages to send.");
  if (messages[messages.length - 1].role !== "user")
    return fail("The last message must be from you.");

  const profile: Profile = {
    skill: ["beginner", "intermediate", "advanced"].includes(body?.profile?.skill)
      ? body.profile.skill
      : "beginner",
    tools: Array.isArray(body?.profile?.tools)
      ? body.profile.tools.filter((t: unknown): t is string => typeof t === "string").slice(0, 10)
      : [],
  };

  if (!config.key) {
    return demoStream(demoReply(messages[messages.length - 1].content));
  }

  const payload = {
    model: config.model,
    stream: true,
    temperature: 0.4,
    max_tokens: 1600,
    messages: [
      { role: "system", content: buildSystemPrompt(profile) },
      ...messages.slice(-HISTORY_WINDOW).map(toUpstream),
    ],
  };

  let upstream: Response;
  try {
    upstream = await fetch(`${config.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.key}`,
      },
      body: JSON.stringify(payload),
      signal: req.signal,
    });
  } catch {
    return fail("Could not reach the model endpoint. Check your network and the base URL.", 502);
  }

  if (!upstream.ok || !upstream.body) {
    let detail = `The model endpoint returned ${upstream.status}.`;
    try {
      const text = await upstream.text();
      const parsed = JSON.parse(text);
      const msg = parsed?.error?.message;
      if (typeof msg === "string") detail = msg.slice(0, 300);
    } catch {
      /* keep generic */
    }
    const hint =
      upstream.status === 401 || upstream.status === 403
        ? " Your API key looks wrong or lacks access to this model."
        : upstream.status === 404
          ? " The model id may be wrong for this endpoint."
          : "";
    return fail(detail + hint, 502);
  }

  return new Response(transform(upstream.body, req.signal), { headers: HEADERS });
}
