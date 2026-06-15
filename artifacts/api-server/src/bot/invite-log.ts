import { appendFile, readFile, mkdir } from "fs/promises";
import { join } from "path";
import { DATA_DIR } from "./storage.js";

const LOG_FILE = join(DATA_DIR, "invite-log.jsonl");

export interface InviteLogEntry {
  time: string;
  userId: string;
  username: string;
  status: "sent" | "skipped" | "failed";
  botIndex: number;
  error?: string;
}

export async function writeLogEntry(entry: InviteLogEntry): Promise<void> {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await appendFile(LOG_FILE, JSON.stringify(entry) + "\n", "utf-8");
  } catch {
    // Non-fatal — log failure shouldn't stop the campaign
  }
}

export async function readRecentLog(limit = 25): Promise<InviteLogEntry[]> {
  try {
    const raw = await readFile(LOG_FILE, "utf-8");
    const lines = raw
      .trim()
      .split("\n")
      .filter(Boolean)
      .slice(-limit);
    return lines.map((l) => JSON.parse(l) as InviteLogEntry);
  } catch {
    return [];
  }
}

export async function clearLog(): Promise<void> {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    const { writeFile } = await import("fs/promises");
    await writeFile(LOG_FILE, "", "utf-8");
  } catch {
    // ignore
  }
}

export function getLogPath(): string {
  return LOG_FILE;
}
