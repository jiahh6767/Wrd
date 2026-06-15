import { type Guild } from "discord.js";
import { loadState, saveState, type CampaignStats } from "./storage.js";
import { logger } from "../lib/logger.js";

let abortController: AbortController | null = null;
let currentStats: CampaignStats | null = null;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export function isRunning(): boolean {
  return abortController !== null && !abortController.signal.aborted;
}

export function getStats(): CampaignStats | null {
  return currentStats;
}

export function stopCampaign(): boolean {
  if (!abortController || abortController.signal.aborted) return false;
  abortController.abort();
  return true;
}

export async function startCampaign(
  guild: Guild,
  inviteLink: string,
  customMessage: string | null
): Promise<void> {
  if (isRunning()) {
    throw new Error("A campaign is already running.");
  }

  abortController = new AbortController();
  const signal = abortController.signal;

  const dmMessage = customMessage
    ? `${customMessage}\n\nJoin here: ${inviteLink}`
    : `Hey! You're invited to join our new server.\n\n**Join here:** ${inviteLink}\n\n*This invite was sent by the server admin.*`;

  logger.info({ guild: guild.name }, "Fetching guild members...");

  let members;
  try {
    members = await guild.members.fetch();
  } catch (err) {
    abortController = null;
    throw new Error(
      "Failed to fetch members. Make sure the bot has the SERVER MEMBERS INTENT enabled in the Discord Developer Portal."
    );
  }

  const humanMembers = [...members.values()].filter((m) => !m.user.bot);

  currentStats = {
    total: humanMembers.length,
    sent: 0,
    failed: 0,
    skipped: 0,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    status: "running",
  };

  const state = await loadState();
  state.lastCampaign = currentStats;
  await saveState(state);

  logger.info(
    { total: humanMembers.length },
    "Starting DM campaign"
  );

  for (const member of humanMembers) {
    if (signal.aborted) {
      currentStats.status = "stopped";
      break;
    }

    try {
      await member.send(dmMessage);
      currentStats.sent++;
      logger.info({ user: member.user.tag }, "DM sent");
    } catch (err: unknown) {
      const code =
        err && typeof err === "object" && "code" in err
          ? (err as { code: number }).code
          : null;
      if (code === 50007) {
        currentStats.skipped++;
        logger.info({ user: member.user.tag }, "DM skipped — user has DMs disabled");
      } else {
        currentStats.failed++;
        logger.warn({ user: member.user.tag, err }, "DM failed");
      }
    }

    if (!signal.aborted) {
      await sleep(1200, signal);
    }
  }

  if (currentStats.status === "running") {
    currentStats.status = "completed";
  }

  currentStats.finishedAt = new Date().toISOString();

  const finalState = await loadState();
  finalState.lastCampaign = currentStats;
  await saveState(finalState);

  logger.info(currentStats, "Campaign finished");

  abortController = null;
}
