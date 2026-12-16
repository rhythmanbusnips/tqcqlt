// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { HealthInfo } from "./types";

export interface ModelConfig {
  key: string;
  baseUrl: string;
  model: string;
  provider: "gateway" | "openai" | "custom";
}

const GATEWAY_BASE = "https://ai-gateway.vercel.sh/v1";
const OPENAI_BASE = "https://api.openai.com/v1";

export function resolveConfig(): ModelConfig {
  const gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const override = process.env.REPAIRNET_BASE_URL?.trim();
  const customBase = process.env.OPENAI_BASE_URL?.trim();

  const provider: ModelConfig["provider"] = gatewayKey
    ? "gateway"
    : customBase
      ? "custom"
      : "openai";

  const key = gatewayKey || openaiKey || "";
  const baseUrl = override || (provider === "gateway" ? GATEWAY_BASE : customBase || OPENAI_BASE);

  const envModel = process.env.REPAIRNET_MODEL?.trim();
  const model = envModel || (provider === "gateway" ? "openai/gpt-4o-mini" : "gpt-4o-mini");

  return { key, baseUrl, model, provider };
}

export function health(config = resolveConfig()): HealthInfo {
  let endpointHost = "none";
  try {
    endpointHost = new URL(config.baseUrl).host;
  } catch {
    /* keep default */
  }

  const weak = /3\.5|7b|8b|mini-instruct/i.test(config.model);

  return {
    configured: Boolean(config.key),
    demo: !config.key,
    model: config.model,
    endpointHost,
    visionWarning: weak,
  };
}
