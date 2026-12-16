"use client";

import type { CaseSnapshot } from "@/lib/extract";
import { TOOL_OPTIONS, type HealthInfo, type Profile, type SkillLevel } from "@/lib/types";

const SKILLS: { id: SkillLevel; label: string; hint: string }[] = [
  { id: "beginner", label: "Novice", hint: "Explain everything, no assumptions" },
  { id: "intermediate", label: "Handy", hint: "Basic tools, follow a procedure" },
  { id: "advanced", label: "Advanced", hint: "Multimeter, terse answers" },
];

function confidenceColor(value: number) {
  if (value >= 70) return "var(--ok)";
  if (value >= 40) return "var(--rust)";
  return "var(--danger)";
}

interface Props {
  snapshot: CaseSnapshot;
  profile: Profile;
  onProfile: (next: Profile) => void;
  health: HealthInfo | null;
  hasMessages: boolean;
  open: boolean;
  onClose: () => void;
  onNew: () => void;
  onExport: () => void;
}

export default function Sidebar({
  snapshot,
  profile,
  onProfile,
  health,
  hasMessages,
  open,
  onClose,
  onNew,
  onExport,
}: Props) {
  const toggleTool = (tool: string) => {
    const has = profile.tools.includes(tool);
    onProfile({
      ...profile,
      tools: has ? profile.tools.filter((t) => t !== tool) : [...profile.tools, tool],
    });
  };

  return (
    <>
      {open && <div className="scrim" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar${open ? " open" : ""}`} aria-label="Case file">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            R
          </div>
          <div>
            <div className="brand-name">REPAIRNET</div>
            <div className="brand-sub">Fix it. Don&apos;t bin it.</div>
          </div>
        </div>

        <div className="side-scroll">
          <section>
            <div className="side-label">
              <span>Case file</span>
              <span>
                {snapshot.turns > 0
                  ? `${snapshot.turns} step${snapshot.turns === 1 ? "" : "s"}`
                  : "—"}
              </span>
            </div>

            <div className="case-field">
              <div className="case-key">Device</div>
              <div className={`case-val${snapshot.device ? "" : " empty"}`}>
                {snapshot.device || "Not identified yet"}
              </div>
            </div>

            <div className="case-field">
              <div className="case-key">Symptom</div>
              <div className={`case-val${snapshot.symptom ? "" : " empty"}`}>
                {snapshot.symptom || "Waiting on your description"}
              </div>
            </div>

            <div className="case-field">
              <div className="case-key">Leading hypothesis</div>
              <div className={`case-val${snapshot.hypothesis ? "" : " empty"}`}>
                {snapshot.hypothesis || "No hypothesis yet"}
              </div>
            </div>

            <div className="case-field">
              <div className="meter-row">
                <span>Confidence</span>
                <span>{snapshot.confidence === null ? "—" : `${snapshot.confidence}%`}</span>
              </div>
              <div
                className="meter"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={snapshot.confidence ?? 0}
                aria-label="Diagnostic confidence"
              >
                <div
                  className="meter-fill"
                  style={{
                    width: `${snapshot.confidence ?? 0}%`,
                    background: confidenceColor(snapshot.confidence ?? 0),
                  }}
                />
              </div>
            </div>

            {snapshot.stop && (
              <div className="flag stop">
                <span aria-hidden="true">⛔</span>
                <span>
                  <strong>Stop condition flagged.</strong> Do not run the device. Read the safety
                  block before touching anything.
                </span>
              </div>
            )}

            {!snapshot.stop && snapshot.gate && (
              <div className="flag warn">
                <span aria-hidden="true">⚠</span>
                <span>
                  <strong>Safety gate active.</strong> Read the hazard block before you start — it
                  may rule the device out entirely.
                </span>
              </div>
            )}
          </section>

          <section>
            <div className="side-label">
              <span>Calibration</span>
            </div>
            <div className="seg" role="group" aria-label="Skill level">
              {SKILLS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={profile.skill === s.id}
                  title={s.hint}
                  onClick={() => onProfile({ ...profile, skill: s.id })}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="side-label" style={{ marginTop: 16 }}>
              <span>Tools you own</span>
            </div>
            <div className="tools">
              {TOOL_OPTIONS.map((tool) => (
                <button
                  key={tool}
                  type="button"
                  className="tool"
                  aria-pressed={profile.tools.includes(tool)}
                  onClick={() => toggleTool(tool)}
                >
                  {tool}
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="side-label">
              <span>Case actions</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn sm" onClick={onExport} disabled={!hasMessages}>
                Export case
              </button>
              <button type="button" className="btn sm" onClick={onNew} disabled={!hasMessages}>
                New case
              </button>
            </div>
          </section>
        </div>

        <div className="side-foot">
          {health?.demo ? (
            <>
              <strong>Demo mode.</strong> No model key found, so replies are scripted. Add a key to{" "}
              <code>.env.local</code> for the real agent.
            </>
          ) : (
            <>Guidance only — not a warranty. If in doubt, stop and call a qualified technician.</>
          )}
        </div>
      </aside>
    </>
  );
}
