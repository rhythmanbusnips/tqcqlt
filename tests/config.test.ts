// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { health, resolveConfig } from "@/lib/config";

const KEYS = [
  "AI_GATEWAY_API_KEY",
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "REPAIRNET_BASE_URL",
  "REPAIRNET_MODEL",
] as const;

let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = {};
  for (const key of KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("resolveConfig", () => {
  it("prefers the AI Gateway and namespaces the model", () => {
    process.env.AI_GATEWAY_API_KEY = "gw-key";
    process.env.OPENAI_API_KEY = "oai-key";
    const cfg = resolveConfig();
    expect(cfg.provider).toBe("gateway");
    expect(cfg.baseUrl).toBe("https://ai-gateway.vercel.sh/v1");
    expect(cfg.model).toBe("openai/gpt-4o-mini");
    expect(cfg.key).toBe("gw-key");
  });

  it("falls back to OpenAI with a plain model id", () => {
    process.env.OPENAI_API_KEY = "oai-key";
    const cfg = resolveConfig();
    expect(cfg.provider).toBe("openai");
    expect(cfg.baseUrl).toBe("https://api.openai.com/v1");
    expect(cfg.model).toBe("gpt-4o-mini");
  });

  it("treats a custom base URL as its own provider", () => {
    process.env.OPENAI_API_KEY = "k";
    process.env.OPENAI_BASE_URL = "https://llm.internal/v1";
    expect(resolveConfig()).toMatchObject({
      provider: "custom",
      baseUrl: "https://llm.internal/v1",
    });
  });

  it("lets REPAIRNET_BASE_URL and REPAIRNET_MODEL win", () => {
    process.env.AI_GATEWAY_API_KEY = "gw";
    process.env.REPAIRNET_BASE_URL = "https://proxy.local/v1";
    process.env.REPAIRNET_MODEL = "anthropic/claude-sonnet-4.5";
    const cfg = resolveConfig();
    expect(cfg.baseUrl).toBe("https://proxy.local/v1");
    expect(cfg.model).toBe("anthropic/claude-sonnet-4.5");
  });

  it("has no key in a clean environment", () => {
    const cfg = resolveConfig();
    expect(cfg.key).toBe("");
    expect(health(cfg).demo).toBe(true);
  });
});

describe("health", () => {
  it("reports demo mode with a visible endpoint host", () => {
    const info = health(resolveConfig());
    expect(info).toMatchObject({
      configured: false,
      demo: true,
      endpointHost: "api.openai.com",
    });
  });

  it("reports configured once a key exists", () => {
    process.env.AI_GATEWAY_API_KEY = "gw";
    expect(health()).toMatchObject({ configured: true, demo: false });
  });

  it("warns about models unlikely to read a photo", () => {
    process.env.OPENAI_API_KEY = "k";
    process.env.REPAIRNET_MODEL = "gpt-3.5-turbo";
    expect(health().visionWarning).toBe(true);
  });

  it("does not warn about a vision model", () => {
    process.env.OPENAI_API_KEY = "k";
    expect(health().visionWarning).toBe(false);
  });
});
