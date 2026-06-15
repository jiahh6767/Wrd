import { Client, GatewayIntentBits, REST, Routes } from "discord.js";
import { logger } from "../lib/logger.js";

export interface WorkerInfo {
  index: number;
  tag: string;
  id: string;
}

interface ManagedWorker extends WorkerInfo {
  client: Client;
}

let workers: ManagedWorker[] = [];

function makeWorkerClient(): Client {
  return new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.DirectMessages],
  });
}

async function loginWorker(
  client: Client,
  token: string,
  index: number
): Promise<WorkerInfo> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(`Worker ${index} login timed out`)),
      15_000
    );
    client.once("ready", (c) => {
      clearTimeout(timeout);
      resolve({ index, tag: c.user.tag, id: c.user.id });
    });
    client.login(token).catch((err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

export async function validateToken(token: string): Promise<{ id: string; username: string }> {
  const rest = new REST({ version: "10" }).setToken(token);
  const user = (await rest.get(Routes.user("@me"))) as { id: string; username: string };
  return user;
}

export async function initWorkers(tokens: string[]): Promise<WorkerInfo[]> {
  for (const w of workers) {
    await w.client.destroy().catch(() => {});
  }
  workers = [];

  const results: WorkerInfo[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const client = makeWorkerClient();
    try {
      const info = await loginWorker(client, tokens[i], i + 1);
      workers.push({ ...info, client });
      results.push(info);
      logger.info({ tag: info.tag, index: info.index }, "Worker bot ready");
    } catch (err) {
      await client.destroy().catch(() => {});
      logger.error({ err, index: i + 1 }, "Worker bot failed to connect");
      throw err;
    }
  }

  return results;
}

export function getWorkers(): ManagedWorker[] {
  return workers;
}

export function getWorkerClients(): Client[] {
  return workers.map((w) => w.client);
}

export function getWorkerCount(): number {
  return workers.length;
}

export async function destroyWorkers(): Promise<void> {
  for (const w of workers) await w.client.destroy().catch(() => {});
  workers = [];
}
