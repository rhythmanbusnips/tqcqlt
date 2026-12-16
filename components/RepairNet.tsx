"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Markdown from "./Markdown";
import Sidebar from "./Sidebar";
import { extractCase } from "@/lib/extract";
import {
  DEFAULT_PROFILE,
  type Attachment,
  type ChatMessage,
  type HealthInfo,
  type Profile,
} from "@/lib/types";

const CASE_KEY = "repairnet.case.v1";
const PROFILE_KEY = "repairnet.profile.v1";
const MAX_ATTACHMENTS = 4;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const EXAMPLES = [
  {
    tag: "Washer",
    text: "Washing machine makes a grinding noise on spin and the clothes come out wet.",
  },
  {
    tag: "Dishwasher",
    text: "Dishwasher won't drain — there's standing water in the bottom after every cycle.",
  },
  { tag: "Fridge", text: "Fridge isn't cold but the freezer is fine. Started about a week ago." },
  {
    tag: "Laptop",
    text: "Laptop turns on, the fan is loud, and it shuts down after a few minutes of use.",
  },
];

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

async function downscale(file: File): Promise<Attachment> {
  const readAsDataUrl = (f: File) =>
    new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = () => reject(new Error("Could not read that file."));
      fr.readAsDataURL(f);
    });

  let source: CanvasImageSource;
  let width = 0;
  let height = 0;
  let closeable: ImageBitmap | null = null;

  try {
    const bitmap = await createImageBitmap(file);
    closeable = bitmap;
    source = bitmap;
    width = bitmap.width;
    height = bitmap.height;
  } catch {
    // HEIC and some camera formats: fall back to <img> decoding
    const dataUrl = await readAsDataUrl(file);
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    source = img;
    width = img.naturalWidth;
    height = img.naturalHeight;
  }

  const max = 1280;
  const scale = Math.min(1, max / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.drawImage(source, 0, 0, w, h);
  closeable?.close();

  return {
    id: uid(),
    name: file.name,
    kind: "image",
    dataUrl: canvas.toDataURL("image/jpeg", 0.82),
    width: w,
    height: h,
  };
}

export default function RepairNet() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nearBottom = useRef(true);

  const snapshot = useMemo(() => extractCase(messages), [messages]);
  const hasMessages = messages.length > 0;

  /* ---------- boot ---------- */

  useEffect(() => {
    try {
      const rawCase = localStorage.getItem(CASE_KEY);
      if (rawCase) {
        const parsed = JSON.parse(rawCase);
        if (Array.isArray(parsed?.messages)) {
          setMessages(
            parsed.messages.map((m: ChatMessage) => ({
              ...m,
              streaming: false,
              attachments: undefined,
            })),
          );
        }
      }
      const rawProfile = localStorage.getItem(PROFILE_KEY);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile);
        if (parsed?.skill) setProfile({ skill: parsed.skill, tools: parsed.tools ?? [] });
      }
    } catch {
      /* corrupt storage — start clean */
    }
    setHydrated(true);

    fetch("/api/health")
      .then((r) => r.json())
      .then((data: HealthInfo) => setHealth(data))
      .catch(() => setHealth(null));
  }, []);

  /* ---------- persistence ---------- */

  useEffect(() => {
    if (!hydrated || streaming) return;
    try {
      // Photos are deliberately not persisted: they are large, and the text
      // transcript is what the case file needs.
      const slim = messages.map((m) => ({ id: m.id, role: m.role, content: m.content }));
      localStorage.setItem(CASE_KEY, JSON.stringify({ messages: slim }));
    } catch {
      /* quota — ignore */
    }
  }, [messages, streaming, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      /* ignore */
    }
  }, [profile, hydrated]);

  /* ---------- layout niceties ---------- */

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  useEffect(() => {
    if (!nearBottom.current) return;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, streaming]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  /* ---------- actions ---------- */

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  }, []);

  const send = useCallback(
    async (raw?: string) => {
      const text = (raw ?? input).trim();
      if (streaming) return;
      if (!text && attachments.length === 0) return;

      const userMessage: ChatMessage = {
        id: uid(),
        role: "user",
        content: text,
        attachments: attachments.length ? attachments : undefined,
      };
      const replyId = uid();
      const placeholder: ChatMessage = {
        id: replyId,
        role: "assistant",
        content: "",
        streaming: true,
      };

      const history = [...messages, userMessage];
      setMessages([...history, placeholder]);
      setInput("");
      setAttachments([]);
      setNotice("");
      setStreaming(true);
      nearBottom.current = true;

      const controller = new AbortController();
      abortRef.current = controller;

      const append = (chunk: string) =>
        setMessages((prev) =>
          prev.map((m) => (m.id === replyId ? { ...m, content: m.content + chunk } : m)),
        );

      const fail = (message: string) =>
        setMessages((prev) =>
          prev.map((m) =>
            m.id === replyId
              ? {
                  ...m,
                  streaming: false,
                  error: true,
                  content: m.content
                    ? `${m.content}\n\n---\n\n**Connection problem.** ${message}`
                    : `**Connection problem.** ${message}`,
                }
              : m,
          ),
        );

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            profile,
            messages: history.map((m) => ({
              role: m.role,
              content: m.content,
              attachments: m.attachments?.map((a) => ({ dataUrl: a.dataUrl })),
            })),
          }),
        });

        if (!res.ok && !res.body) {
          fail(`The server returned ${res.status}.`);
          return;
        }
        if (!res.body) {
          fail("No response stream from the server.");
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let errored = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const parts = buffer.split("\n");
          buffer = parts.pop() ?? "";

          for (const part of parts) {
            if (!part.trim()) continue;
            let evt: { t?: string; v?: string; m?: string };
            try {
              evt = JSON.parse(part);
            } catch {
              continue;
            }
            if (evt.t === "delta" && typeof evt.v === "string") append(evt.v);
            else if (evt.t === "error") {
              errored = true;
              fail(evt.m || "The model call failed.");
            }
          }
          if (errored) break;
        }

        setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, streaming: false } : m)));
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === replyId
                ? {
                    ...m,
                    streaming: false,
                    content: m.content ? `${m.content}\n\n_(stopped)_` : "_(stopped)_",
                  }
                : m,
            ),
          );
        } else {
          fail("Check your network connection and try again. Your case is saved.");
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
      }
    },
    [attachments, input, messages, profile, streaming],
  );

  const onFiles = useCallback(async (files: FileList | null) => {
    if (!files?.length) return;
    const picked = Array.from(files).slice(0, MAX_ATTACHMENTS);
    const next: Attachment[] = [];

    for (const file of picked) {
      if (!file.type.startsWith("image/")) {
        setNotice(`"${file.name}" is not an image. Photos and screenshots only.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setNotice(`"${file.name}" is too large (max 20 MB).`);
        continue;
      }
      try {
        next.push(await downscale(file));
      } catch {
        setNotice(`Could not read "${file.name}". Try a JPG or PNG screenshot.`);
      }
    }

    if (next.length) {
      setAttachments((prev) => [...prev, ...next].slice(0, MAX_ATTACHMENTS));
    }
  }, []);

  const newCase = useCallback(() => {
    if (hasMessages && !window.confirm("Close this case and start a new one?")) return;
    abortRef.current?.abort();
    setMessages([]);
    setAttachments([]);
    setInput("");
    setStreaming(false);
    setMenuOpen(false);
    try {
      localStorage.removeItem(CASE_KEY);
    } catch {
      /* ignore */
    }
    taRef.current?.focus();
  }, [hasMessages]);

  const exportCase = useCallback(() => {
    const lines: string[] = [];
    lines.push(`# REPAIRNET case${snapshot.device ? ` — ${snapshot.device}` : ""}`);
    lines.push(`_Exported ${new Date().toLocaleString()}_`);
    lines.push("");
    lines.push("## Case file");
    lines.push(`- **Device:** ${snapshot.device || "unknown"}`);
    lines.push(`- **Symptom:** ${snapshot.symptom || "unknown"}`);
    lines.push(`- **Leading hypothesis:** ${snapshot.hypothesis || "none"}`);
    lines.push(
      `- **Confidence:** ${snapshot.confidence === null ? "unknown" : `${snapshot.confidence}%`}`,
    );
    lines.push(`- **Skill calibration:** ${profile.skill}`);
    lines.push(
      `- **Tools:** ${profile.tools.length ? profile.tools.join(", ") : "none confirmed"}`,
    );
    lines.push("");
    lines.push("---");
    lines.push("");

    for (const m of messages) {
      lines.push(`## ${m.role === "user" ? "You" : "REPAIRNET"}`);
      lines.push("");
      // Demote in-message headings so the transcript nests correctly.
      const body = (m.content.trim() || "_(empty)_").replace(/^(#{1,3})\s/gm, "#$1 ");
      lines.push(body);
      if (m.attachments?.length) {
        lines.push("");
        lines.push(`_${m.attachments.length} photo(s) attached in the app, not exported._`);
      }
      lines.push("");
    }

    lines.push("---");
    lines.push(
      "_Generated by REPAIRNET. Guidance only — not a warranty or a substitute for a qualified technician._",
    );

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const slug =
      (snapshot.device || "case")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "case";
    a.download = `repairnet-${slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [messages, profile, snapshot]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
    if (e.key === "Escape" && streaming) stop();
  };

  const status = health
    ? health.demo
      ? { label: "Demo mode", cls: "demo" }
      : { label: `Live · ${health.model}`, cls: "live" }
    : { label: "Connecting…", cls: "" };

  /* ---------- render ---------- */

  return (
    <div className="app">
      <Sidebar
        snapshot={snapshot}
        profile={profile}
        onProfile={setProfile}
        health={health}
        hasMessages={hasMessages}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onNew={newCase}
        onExport={exportCase}
      />

      <main className="main">
        <header className="topbar">
          <button
            type="button"
            className="btn ghost sidebar-toggle"
            onClick={() => setMenuOpen(true)}
            aria-label="Open case file"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2 4h12M2 8h12M2 12h12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            Case
          </button>

          <div className="topbar-title">{snapshot.device || "New case"}</div>
          <div className="topbar-spacer" />

          <span className="pill" title={health ? `Endpoint: ${health.endpointHost}` : undefined}>
            <span className={`dot ${status.cls}`} />
            {status.label}
          </span>

          <button
            type="button"
            className="btn ghost"
            onClick={exportCase}
            disabled={!hasMessages}
            title="Download this case as markdown"
            aria-label="Export case"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 2v8m0 0 3-3m-3 3L5 7M2.5 12.5h11"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="hide-sm">Export</span>
          </button>

          <button
            type="button"
            className="btn ghost"
            onClick={newCase}
            disabled={!hasMessages}
            aria-label="New case"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 3v10M3 8h10"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span className="hide-sm">New</span>
          </button>
        </header>

        <div
          className="thread"
          ref={threadRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
          }}
          role="log"
          aria-live="polite"
          aria-label="Repair conversation"
        >
          {messages.length === 0 ? (
            <div className="empty-state">
              <div className="empty-kicker">No case open</div>
              <h1>What&apos;s broken?</h1>
              <p>
                Tell me what it is, what it&apos;s doing wrong, and when it started. Add a photo of
                the label or the fault if you can — I&apos;ll read it. We&apos;ll go one step at a
                time, and I&apos;ll stop you before anything dangerous.
              </p>
              <div className="examples">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.tag}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setInput(ex.text);
                      taRef.current?.focus();
                    }}
                  >
                    <span className="chip-tag">{ex.tag}</span>
                    <span>{ex.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="thread-inner">
              {messages.map((m) =>
                m.role === "user" ? (
                  <div className="msg user" key={m.id}>
                    <div className="msg-meta">You</div>
                    <div className="bubble-user">{m.content}</div>
                    {m.attachments?.length ? (
                      <div className="attach-strip">
                        {m.attachments.map((a) => (
                          <a
                            key={a.id}
                            href={a.dataUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${a.name} — open full size`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img key={a.id} src={a.dataUrl} alt={a.name} />
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="msg assistant" key={m.id}>
                    <div className="msg-meta">
                      <span>REPAIRNET</span>
                      {m.streaming && <span>· working</span>}
                    </div>
                    <div className={`bubble-assistant${m.error ? " error" : ""}`}>
                      {m.content ? (
                        <Markdown text={m.content} />
                      ) : (
                        <span className="thinking">
                          Reading the symptoms <i /> <i /> <i />
                        </span>
                      )}
                      {m.streaming && m.content ? (
                        <span className="caret" aria-hidden="true" />
                      ) : null}
                    </div>
                  </div>
                ),
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <div className="composer-wrap">
          <div
            className={`composer${dragging ? " dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              setDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void onFiles(e.dataTransfer.files);
            }}
          >
            {attachments.length > 0 && (
              <div className="attach-tray">
                {attachments.map((a) => (
                  <div className="thumb" key={a.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.dataUrl} alt={a.name} />
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== a.id))}
                      aria-label={`Remove ${a.name}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              ref={taRef}
              value={input}
              rows={1}
              placeholder={
                hasMessages
                  ? "Report what you found, or ask a follow-up…"
                  : "e.g. Bosch front-load washer, grinding on spin, model from the door label…"
              }
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              onPaste={(e) => {
                const files = e.clipboardData?.files;
                if (files?.length) {
                  e.preventDefault();
                  void onFiles(files);
                }
              }}
              aria-label="Describe the fault"
            />

            <div className="composer-bar">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  void onFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => fileRef.current?.click()}
                disabled={attachments.length >= MAX_ATTACHMENTS || streaming}
                title="Attach a photo"
                aria-label="Attach a photo"
              >
                <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M13.5 7.5 8.2 12.8a2.1 2.1 0 0 0 3 3l5.6-5.6a3.9 3.9 0 0 0-5.5-5.5l-6 6a5.7 5.7 0 0 0 8 8l4.6-4.6"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <span className="composer-hint">
                {notice ||
                  (streaming ? "Press Esc to stop" : "Enter to send · Shift+Enter for a new line")}
              </span>

              {streaming ? (
                <button
                  type="button"
                  className="send stop"
                  onClick={stop}
                  aria-label="Stop generating"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                    <rect x="2" y="2" width="8" height="8" rx="1.5" fill="currentColor" />
                  </svg>
                </button>
              ) : (
                <button
                  type="button"
                  className="send"
                  onClick={() => void send()}
                  disabled={!input.trim() && attachments.length === 0}
                  aria-label="Send"
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M8 13V3m0 0L3.5 7.5M8 3l4.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}
            </div>
          </div>

          <p className="foot-note">
            Photos are downscaled in your browser and sent only to your model endpoint — never
            stored on a server. Guidance only, not a warranty. If in doubt, stop and call a
            qualified technician.
          </p>
        </div>
      </main>
    </div>
  );
}
