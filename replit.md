# Discord Invite Bot

A Discord bot that DMs all members of your old server with an invite link to your new server. Supports both `!` prefix commands and `/` slash commands. Deployable on Railway.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the bot + API server (port from `PORT` env)
- `pnpm --filter @workspace/api-server run build` — compile TypeScript via esbuild
- `pnpm --filter @workspace/api-server run typecheck` — full TypeScript check

## Required Environment Variables

| Variable | Description |
|---|---|
| `DISCORD_BOT_TOKEN` | Bot token from [Discord Developer Portal](https://discord.com/developers/applications) |
| `PORT` | HTTP server port (Railway sets this automatically) |

## Optional Environment Variables

| Variable | Default | Description |
|---|---|---|
| `BOT_PREFIX` | `!` | Prefix for text commands |
| `DATA_DIR` | `./data` | Where the bot stores its persistent state JSON |

## Bot Commands

| Command | Description | Permission |
|---|---|---|
| `/help` · `!help` | Show all commands | Anyone |
| `/setinvite <link>` · `!setinvite <link>` | Set the new server invite link | Manage Server |
| `/setmessage <text>` · `!setmessage <text>` | Set a custom DM message | Manage Server |
| `/startdm` · `!startdm` | Start DMing all members | Manage Server |
| `/stopdm` · `!stopdm` | Stop the running campaign | Manage Server |
| `/status` · `!status` | Show campaign progress | Anyone |

## Stack

- pnpm workspaces, Node.js 22, TypeScript 5.9
- Discord: discord.js v14
- API: Express 5
- Build: esbuild (ESM bundle)

## Discord Developer Portal Setup

1. Go to https://discord.com/developers/applications → New Application
2. Bot → Add Bot → copy the Token → set as `DISCORD_BOT_TOKEN`
3. Bot → Privileged Gateway Intents → enable **Server Members Intent** and **Message Content Intent**
4. OAuth2 → URL Generator → Scopes: `bot`, `applications.commands`
5. Bot Permissions: `Send Messages`, `Read Message History`, `View Channels`
6. Copy the generated URL and invite the bot to your old server

## Deploy to Railway

1. Push this repo to GitHub
2. New Railway project → Deploy from GitHub repo
3. Set environment variables: `DISCORD_BOT_TOKEN`, `PORT` (Railway auto-sets PORT)
4. Railway detects the `Dockerfile` automatically

## Where things live

- `artifacts/api-server/src/bot/` — all Discord bot code
- `artifacts/api-server/src/bot/campaign.ts` — DM campaign manager (rate-limited, stoppable)
- `artifacts/api-server/src/bot/storage.ts` — persistent JSON state
- `artifacts/api-server/src/bot/commands/` — individual command handlers
- `data/state.json` — runtime state (invite link, campaign stats)
- `Dockerfile` — Railway deployment
- `railway.json` — Railway config
- `.env.example` — environment variable reference

## Architecture decisions

- Bot and HTTP server run in the same process. The HTTP server is kept for health checks (`/api/health`) which Railway uses to verify the service is alive.
- Campaign runs asynchronously — bot responds immediately, then DMs in the background. An `AbortController` makes it stoppable mid-run.
- Rate: 1 DM per 1.2 seconds to stay well under Discord's limits (~2000 DMs ≈ 40 minutes).
- State persists to `data/state.json` so the invite link survives restarts. On Railway the filesystem is ephemeral between deploys, but the invite link can be re-set with a single command.

## Gotchas

- **Server Members Intent must be enabled** in the Developer Portal (Privileged Intent) or `!startdm` will fail with a fetch error.
- **Message Content Intent must be enabled** for prefix (`!`) commands to work.
- Users with DMs disabled are counted as "skipped" — not failed.
- Slash commands are registered globally and may take up to 1 hour to propagate on first deploy.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._
