// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { describe, expect, it } from "vitest";
import { demoReply } from "@/lib/demo";

const HEADERS = [
  "Current Assessment",
  "Safety Check",
  "Next Step",
  "What I Need From You",
  "Sources",
];

describe("demoReply", () => {
  it("is always labelled as scripted, never as a diagnosis", () => {
    const reply = demoReply("my washer grinds");
    expect(reply).toContain("DEMO MODE");
    expect(reply).toContain("not a real diagnosis");
  });

  it("always emits the full output contract", () => {
    for (const input of ["washer grinds", "microwave dead", "toaster won't stay down", "???"]) {
      const reply = demoReply(input);
      for (const header of HEADERS) {
        expect(reply).toContain(header);
      }
    }
  });

  it("matches a front-load washer to the drum/bearing branch", () => {
    const reply = demoReply("Bosch front-load washing machine grinding on spin");
    expect(reply).toContain("Washing machine");
    expect(reply).toContain("bearing");
    expect(reply).toContain("unplugged");
  });

  it("hard-stops on a microwave instead of inviting a teardown", () => {
    const reply = demoReply("microwave hums but doesn't heat");
    expect(reply).toContain("Do not open the cabinet");
    expect(reply).toContain("professional");
  });

  it("routes dishwashers to the filter and drain path", () => {
    const reply = demoReply("dishwasher has standing water");
    expect(reply).toContain("filter");
    expect(reply).toContain("drain");
  });

  it("asks for the basics when it cannot identify the device", () => {
    const reply = demoReply("something is wrong with it");
    expect(reply).toContain("Unidentified appliance");
    expect(reply).toContain("what the item is");
  });
});
