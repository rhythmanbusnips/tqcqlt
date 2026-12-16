// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { describe, expect, it } from "vitest";
import { extractCase } from "@/lib/extract";
import type { ChatMessage } from "@/lib/types";

const user = (content: string, id = "u1"): ChatMessage => ({ id, role: "user", content });
const assistant = (content: string, id = "a1"): ChatMessage => ({ id, role: "assistant", content });

const CONTRACT = `## Current Assessment
**Device:** Front-load washer
**Symptom:** Grinding noise on spin, clothes still wet
**Leading hypothesis:** Worn drum bearing
**Confidence:** 60%

## Safety Check
**Unplug before opening anything.** STOP if you see water near the control board.

## Next Step
1. With the machine unplugged, rotate the drum by hand.
`;

describe("extractCase", () => {
  it("returns an empty snapshot for no messages", () => {
    const snap = extractCase([]);
    expect(snap.device).toBe("");
    expect(snap.confidence).toBeNull();
    expect(snap.turns).toBe(0);
  });

  it("pulls the contract fields out of the latest assistant reply", () => {
    const snap = extractCase([user("washer grinding"), assistant(CONTRACT)]);
    expect(snap.device).toBe("Front-load washer");
    expect(snap.symptom).toBe("Grinding noise on spin, clothes still wet");
    expect(snap.hypothesis).toBe("Worn drum bearing");
    expect(snap.confidence).toBe(60);
    expect(snap.turns).toBe(1);
  });

  it("marks the safety gate without crying wolf on a conditional STOP", () => {
    const snap = extractCase([user("washer"), assistant(CONTRACT)]);
    expect(snap.gate).toBe(true);
    expect(snap.stop).toBe(false);
  });

  it("escalates when the reply says not to run the device", () => {
    const text = `## Current Assessment
**Device:** Microwave
**Leading hypothesis:** Magnetron failure
**Confidence:** 40%

## Safety Check
**Do not run the device.** A microwave stores lethal charge.
`;
    const snap = extractCase([user("microwave dead"), assistant(text)]);
    expect(snap.stop).toBe(true);
  });

  it("tolerates a reply with no contract at all", () => {
    const snap = extractCase([
      user("The lamp flickers"),
      assistant("The bearing is probably worn, but I need the model number."),
    ]);
    expect(snap.hypothesis).toBe("The bearing is probably worn, but I need the model number.");
    expect(snap.confidence).toBeNull();
    expect(snap.turns).toBe(0);
  });

  it("falls back to the first user message for the symptom", () => {
    const snap = extractCase([user("Dishwasher won't drain"), assistant("Tell me more.")]);
    expect(snap.symptom).toBe("Dishwasher won't drain");
  });

  it("reads confidence given as a word", () => {
    const text = "## Current Assessment\n**Device:** Kettle\n**Confidence:** High\n";
    expect(extractCase([user("kettle"), assistant(text)]).confidence).toBe(80);
  });

  it("counts guidance turns from assistant replies", () => {
    const twoSteps = [assistant(CONTRACT, "a1"), assistant(CONTRACT, "a2")];
    expect(extractCase([user("x"), ...twoSteps]).turns).toBe(2);
  });
});
