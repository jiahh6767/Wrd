import { readFile, writeFile, mkdir } from "fs/promises";
import { join } from "path";

export const DATA_DIR = process.env["DATA_DIR"] || join(process.cwd(), "data");
const STATE_FILE = join(DATA_DIR, "state.json");

export interface CampaignStats {
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  startedAt: string;
  finishedAt: string | null;
  status: "idle" | "running" | "stopped" | "completed";
}

export interface BotState {
  inviteLink: string | null;
  customMessage: string | null;
  lastCampaign: CampaignStats | null;
  workerTokens: string[];
}

const defaultState: BotState = {
  inviteLink: null,
  customMessage: null,
  lastCampaign: null,
  workerTokens: [],
};

export async function loadState(): Promise<BotState> {
  try {
    const data = await readFile(STATE_FILE, "utf-8");
    return { ...defaultState, ...JSON.parse(data) };
  } catch {
    return { ...defaultState };
  }
}

export async function saveState(state: BotState): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2), "utf-8");
}
