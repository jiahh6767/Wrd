import { Router } from "express";
import { loadState, saveState } from "../bot/storage.js";
import { validateToken, initWorkers, getWorkers, destroyWorkers } from "../bot/workers.js";
import { startCampaign, stopCampaign, isRunning, getStats } from "../bot/campaign.js";
import { readRecentLog } from "../bot/invite-log.js";
import { logger } from "../lib/logger.js";

const router = Router();

const INVITE_RE = /^https?:\/\/(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/\S+/;
const MAX_WORKERS = 3;

router.get("/status", async (_req, res) => {
  const state = await loadState();
  const workers = getWorkers();
  const liveStats = getStats();
  const campaign = liveStats ?? state.lastCampaign ?? {
    total: 0, sent: 0, failed: 0, skipped: 0,
    startedAt: new Date().toISOString(), finishedAt: null, status: "idle" as const,
  };

  const primaryOnline = !!process.env["DISCORD_BOT_TOKEN"];
  const bots = [
    { index: 0, label: "Bot 1 (Primary)", tag: null, online: primaryOnline, isPrimary: true },
    ...state.workerTokens.map((_, i) => {
      const w = workers.find((w) => w.index === i + 1);
      return {
        index: i + 1,
        label: `Bot ${i + 2} (Worker ${i + 1})`,
        tag: w?.tag ?? null,
        online: !!w,
        isPrimary: false,
      };
    }),
  ];

  res.json({
    inviteLink: state.inviteLink,
    customMessage: state.customMessage,
    campaign,
    bots: {
      bots,
      totalConfigured: bots.length,
      totalOnline: bots.filter((b) => b.online).length,
    },
  });
});

router.post("/invite-link", async (req, res) => {
  const { link } = req.body as { link?: string };
  if (!link || !INVITE_RE.test(link.trim())) {
    return res.status(400).json({ ok: false, message: "Invalid Discord invite URL." });
  }
  const state = await loadState();
  state.inviteLink = link.trim();
  await saveState(state);
  res.json({ ok: true, message: "Invite link saved." });
});

router.post("/message", async (req, res) => {
  const { message } = req.body as { message?: string };
  if (!message || message.trim().length === 0) {
    return res.status(400).json({ ok: false, message: "Message cannot be empty." });
  }
  if (message.trim().length > 1500) {
    return res.status(400).json({ ok: false, message: "Message is too long (max 1500 chars)." });
  }
  const state = await loadState();
  state.customMessage = message.trim();
  await saveState(state);
  res.json({ ok: true, message: "Custom message saved." });
});

router.get("/bots", async (_req, res) => {
  const state = await loadState();
  const workers = getWorkers();
  const primaryOnline = !!process.env["DISCORD_BOT_TOKEN"];

  const bots = [
    { index: 0, label: "Bot 1 (Primary)", tag: null, online: primaryOnline, isPrimary: true },
    ...state.workerTokens.map((_, i) => {
      const w = workers.find((w) => w.index === i + 1);
      return { index: i + 1, label: `Bot ${i + 2} (Worker ${i + 1})`, tag: w?.tag ?? null, online: !!w, isPrimary: false };
    }),
  ];

  res.json({ bots, totalConfigured: bots.length, totalOnline: bots.filter((b) => b.online).length });
});

router.post("/bots", async (req, res) => {
  const { token } = req.body as { token?: string };
  if (!token?.trim()) {
    return res.status(400).json({ ok: false, message: "Token is required." });
  }

  const state = await loadState();
  if (state.workerTokens.length >= MAX_WORKERS) {
    return res.status(400).json({ ok: false, message: `Max ${MAX_WORKERS} worker bots allowed.` });
  }

  const trimmed = token.trim();
  const primaryToken = process.env["DISCORD_BOT_TOKEN"] ?? "";
  if (trimmed === primaryToken || state.workerTokens.includes(trimmed)) {
    return res.status(400).json({ ok: false, message: "That token is already registered." });
  }

  let botInfo: { id: string; username: string };
  try {
    botInfo = await validateToken(trimmed);
  } catch {
    return res.status(400).json({ ok: false, message: "Invalid token — could not authenticate with Discord." });
  }

  state.workerTokens.push(trimmed);
  await saveState(state);

  initWorkers(state.workerTokens).catch((err) =>
    logger.error({ err }, "Worker init failed after addbot via API")
  );

  res.json({ ok: true, message: `Worker bot "${botInfo.username}" added. Total bots: ${state.workerTokens.length + 1}.` });
});

router.delete("/bots/:index", async (req, res) => {
  const idx = parseInt(req.params["index"] ?? "", 10);
  const state = await loadState();

  if (isNaN(idx) || idx < 1 || idx > state.workerTokens.length) {
    return res.status(400).json({ ok: false, message: `Invalid index. Use 1–${state.workerTokens.length}.` });
  }

  state.workerTokens.splice(idx - 1, 1);
  await saveState(state);

  destroyWorkers().then(() => {
    if (state.workerTokens.length > 0) return initWorkers(state.workerTokens);
  }).catch((err) => logger.error({ err }, "Worker reinit failed after removebot via API"));

  res.json({ ok: true, message: `Worker bot ${idx} removed.` });
});

router.post("/campaign/start", async (req, res) => {
  if (isRunning()) {
    return res.status(400).json({ ok: false, message: "A campaign is already running." });
  }

  const state = await loadState();
  if (!state.inviteLink) {
    return res.status(400).json({ ok: false, message: "No invite link set." });
  }

  const { getDiscordClient } = await import("../bot/client-ref.js");
  const { guild: guildId } = (req.body ?? {}) as { guild?: string };

  const client = getDiscordClient();
  if (!client) {
    return res.status(400).json({ ok: false, message: "Bot is not connected. Set DISCORD_BOT_TOKEN and restart." });
  }

  const guilds = [...client.guilds.cache.values()];
  if (guilds.length === 0) {
    return res.status(400).json({ ok: false, message: "Bot is not in any servers." });
  }

  const guild = guildId ? client.guilds.cache.get(guildId) : guilds[0];
  if (!guild) {
    return res.status(400).json({ ok: false, message: "Server not found." });
  }

  const { getWorkerClients } = await import("../bot/workers.js");
  const workerClients = getWorkerClients();

  startCampaign(guild, client, workerClients, state.inviteLink, state.customMessage).catch((err) =>
    logger.error({ err }, "Campaign error (API-triggered)")
  );

  res.json({ ok: true, message: "Campaign started." });
});

router.post("/campaign/stop", (_req, res) => {
  const stopped = stopCampaign();
  res.json({ ok: stopped, message: stopped ? "Campaign stopped." : "No campaign is running." });
});

router.get("/log", async (req, res) => {
  const filter = (req.query["filter"] as string) || "all";
  const limit = parseInt((req.query["limit"] as string) || "50", 10);
  const entries = await readRecentLog(limit);

  const filtered = filter === "all" ? entries : entries.filter((e) => e.status === filter);
  const sent = entries.filter((e) => e.status === "sent").length;
  const skipped = entries.filter((e) => e.status === "skipped").length;
  const failed = entries.filter((e) => e.status === "failed").length;

  res.json({ entries: filtered, total: entries.length, sent, skipped, failed });
});

export default router;
