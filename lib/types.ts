export type Role = "user" | "assistant";

export interface Attachment {
  id: string;
  name: string;
  /** data: URL — never uploaded anywhere except the model endpoint */
  dataUrl: string;
  kind: "image";
  width?: number;
  height?: number;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  attachments?: Attachment[];
  /** true while the assistant text is still streaming in */
  streaming?: boolean;
  error?: boolean;
}

export type SkillLevel = "beginner" | "intermediate" | "advanced";

export interface Profile {
  skill: SkillLevel;
  tools: string[];
}

export const TOOL_OPTIONS = [
  "Screwdrivers",
  "Multimeter",
  "Pliers / wrench",
  "Soldering iron",
  "Socket set",
  "Torx / hex bits",
  "None yet",
] as const;

export const DEFAULT_PROFILE: Profile = { skill: "beginner", tools: [] };

export interface HealthInfo {
  configured: boolean;
  demo: boolean;
  model: string;
  endpointHost: string;
  visionWarning: boolean;
}
