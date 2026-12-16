// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { ChatMessage } from "./types";

export interface CaseSnapshot {
  device: string;
  symptom: string;
  hypothesis: string;
  confidence: number | null;
  /** the model explicitly told the user not to run the device */
  stop: boolean;
  /** a safety block exists — worth reading before touching anything */
  gate: boolean;
  turns: number;
}

const EMPTY: CaseSnapshot = {
  device: "",
  symptom: "",
  hypothesis: "",
  confidence: null,
  stop: false,
  gate: false,
  turns: 0,
};

/** Grab the body of a "## Something" section. */
function section(text: string, name: string): string {
  const re = new RegExp(
    `^#{1,3}\\s*[^\\n]*${name}[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|(?![\\s\\S]))`,
    "im",
  );
  return text.match(re)?.[1] ?? "";
}

/** Grab "Label: value" out of a section, tolerating markdown bold and bullets. */
function field(block: string, label: string): string {
  const clean = block.replace(/\*\*/g, "").replace(/^[-•*]\s+/gm, "");
  const m = clean.match(new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, "im"));
  if (!m) return "";
  return m[1].trim().slice(0, 240);
}

function parseConfidence(block: string): number | null {
  const pct = block.match(/(\d{1,3})\s*%/);
  if (pct) {
    const n = Number(pct[1]);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null;
  }
  if (/\bhigh\b/i.test(block)) return 80;
  if (/\bmedium\b/i.test(block)) return 50;
  if (/\blow\b/i.test(block)) return 25;
  return null;
}

export function extractCase(messages: ChatMessage[]): CaseSnapshot {
  if (!messages.length) return EMPTY;

  const assistant = [...messages].reverse().find((m) => m.role === "assistant" && m.content.trim());
  const firstUser = messages.find((m) => m.role === "user");

  const snapshot: CaseSnapshot = { ...EMPTY };
  snapshot.turns = messages.filter(
    (m) => m.role === "assistant" && /next step/i.test(m.content),
  ).length;

  if (!assistant) {
    snapshot.symptom = (firstUser?.content ?? "").slice(0, 160);
    return snapshot;
  }

  const assessment = section(assistant.content, "Current Assessment");
  const safety = section(assistant.content, "Safety Check");

  snapshot.device = field(assessment, "Device");
  snapshot.symptom = field(assessment, "Symptom") || (firstUser?.content ?? "").slice(0, 160);
  snapshot.hypothesis = field(assessment, "Leading hypothesis") || field(assessment, "Hypothesis");
  snapshot.confidence = parseConfidence(assessment);
  // Most STOP mentions are conditional ("STOP if you see..."). Only escalate the
  // banner when the model actually told the user not to run the thing.
  snapshot.gate = safety.trim().length > 0;
  snapshot.stop = /do not (run|use|operate|plug|proceed|touch)/i.test(safety);

  // The model sometimes writes prose instead of the contract; degrade gracefully.
  if (!snapshot.device && !snapshot.hypothesis) {
    const line = assistant.content
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#") && !l.startsWith(">"));
    snapshot.hypothesis = (line ?? "").replace(/\*\*/g, "").slice(0, 200);
  }

  return snapshot;
}
