// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { describe, expect, it } from "vitest";
import { SYSTEM_PROMPT, buildSystemPrompt } from "@/lib/prompt";

describe("SYSTEM_PROMPT", () => {
  it("carries the five section contract the UI parses", () => {
    for (const header of [
      "## Current Assessment",
      "## Safety Check",
      "## Next Step",
      "## What I Need From You",
      "## Sources",
    ]) {
      expect(SYSTEM_PROMPT).toContain(header);
    }
  });

  it("forbids inventing part numbers and manuals", () => {
    expect(SYSTEM_PROMPT).toMatch(/Never fabricate manual references, part numbers/);
  });

  it("requires a safety gate before any diagnostic step", () => {
    expect(SYSTEM_PROMPT).toMatch(/STOP conditions/);
    expect(SYSTEM_PROMPT).toMatch(/Unplug|unplug/);
  });

  it("forbids bypassing safety interlocks", () => {
    expect(SYSTEM_PROMPT).toMatch(/bypassing safety interlocks/);
  });
});

describe("buildSystemPrompt", () => {
  it("names the agent and states the tools it may assume", () => {
    const prompt = buildSystemPrompt({
      skill: "intermediate",
      tools: ["Screwdrivers", "Multimeter"],
    });
    expect(prompt).toContain("REPAIRNET");
    expect(prompt).toContain("Screwdrivers, Multimeter");
    expect(prompt).toContain("Skill level: intermediate");
  });

  it("says so when no tools are confirmed", () => {
    expect(buildSystemPrompt({ skill: "beginner", tools: [] })).toContain(
      "Tools available: none confirmed",
    );
  });

  it("keeps beginner guidance literal", () => {
    expect(buildSystemPrompt({ skill: "beginner", tools: [] })).toMatch(/Define every term/);
  });

  it("keeps advanced guidance terse but still gated", () => {
    const prompt = buildSystemPrompt({ skill: "advanced", tools: ["Multimeter"] });
    expect(prompt).toMatch(/Be terse/);
    expect(prompt).toMatch(/lethal hazards/);
  });
});
