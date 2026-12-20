# Discord Announcement Bot

**Announcements on time. No spreadsheet, no manual reminder.**

A bot for administrators to schedule a message and the time it should fire. The announcement can go out **once** or **every day**, at one or more times.

[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-77DD77?logo=node.js&logoColor=white)](https://nodejs.org/)
[![discord.js](https://img.shields.io/badge/discord.js-14-5865F2?logo=discord&logoColor=white)](https://discord.js.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**English** · [Português (BR)](README.pt-BR.md)

[Quick start](#quick-start) ·
[Usage](#usage) ·
[Configuration](#configuration) ·
[Hosting](#hosting) ·
[Troubleshooting](#troubleshooting)

---

## Why

Meeting, opening, and reminder posts usually depend on someone remembering to send them. This bot stores the message, channel, and time, then posts on its own.

- **Administrators only.** Creating, pausing, or deleting an announcement requires Discord's **Administrator** permission.
- **Daily without a date.** `/aviso diario` asks only for the message, time, and channel.
- **One-shot with a date.** `/aviso unico` also asks for the day, in `DD/MM/YYYY` format.
- **Persisted.** Announcements survive a restart in SQLite.

## Features

- Portuguese slash commands: daily, one-shot, list, pause, resume, and delete.
- Multiple times on the same daily announcement, for example `08:00,12:00,18:00`.
- Default timezone `America/Sao_Paulo`.
- Local persistence with `node:sqlite`.
- `systemd` service to keep the bot running on an Ubuntu server.
- Unit tests for scheduling, validation, and channel permissions.

## Quick start

Requirements: **Node.js >= 22** and **Git**.

```bash
git clone https://github.com/WilliamClown/bot_aviso_discord.git
cd bot_aviso_discord
copy .env.example .env
npm install
npm test
npm start
```

On Linux or macOS, use `cp .env.example .env` instead of `copy`.

> **Windows:** if PowerShell says `npm.ps1 cannot be loaded because running scripts is disabled`, use `npm.cmd` (`npm.cmd install`, `npm.cmd start`).

### Create the bot on Discord

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and create an application.
2. In **Bot**, copy the token.
3. In **OAuth2 → URL Generator**, enable `bot` and `applications.commands`.
4. Bot permissions: `View Channels`, `Send Messages`, and `Embed Links`.
5. Open the generated URL and add the bot to the server.
6. Copy the **Application ID** and the **server ID**.

Fill `.env` with `DISCORD_TOKEN=seu token aqui`, plus `CLIENT_ID` and `GUILD_ID`. `GUILD_ID` makes the commands show up immediately.

## Usage

Only members with the **Administrator** permission can see and use these commands.

| Command | What it does |
| --- | --- |
| `/aviso diario` | Creates an announcement that repeats every day, with no date |
| `/aviso unico` | Creates a one-shot announcement, with date and time |
| `/aviso listar` | Lists the server announcements and each ID |
| `/aviso pausar` | Pauses an announcement by ID |
| `/aviso retomar` | Resumes a paused announcement |
| `/aviso excluir` | Deletes an announcement by ID |

Daily announcement:

```
/aviso diario mensagem: Bom dia, equipe! horario: 08:00,12:00,18:00 canal: #avisos
```

One-shot announcement:

```
/aviso unico mensagem: Reunião às 20h horario: 20:00 data: 25/12/2026 canal: #avisos
```

| Script | What it does |
| --- | --- |
| `npm start` | Starts the bot |
| `npm run dev` | Starts the bot and reloads on save |
| `npm run build` | Builds `dist/` |
| `npm run start:prod` | Starts the compiled version |
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Checks types |

Times use the `TZ` timezone. Time format: `HH:MM`. Date format: `DD/MM/YYYY`.

If the bot is offline when a one-shot announcement is due, it still sends if it comes back within 1 hour. After that the announcement expires. A missed daily announcement is not replayed in a batch: the bot schedules the next future time.

## Configuration

Copy `.env.example` to `.env`. `.env` is not committed to Git.

| Variable | Effect |
| --- | --- |
| `DISCORD_TOKEN` | Bot token |
| `CLIENT_ID` | Application ID |
| `GUILD_ID` | Server ID. With it, commands appear immediately |
| `TZ` | Timezone for scheduled times. Default: `America/Sao_Paulo` |
| `DATABASE_PATH` | SQLite path. Default: `data/avisos.db` |
| `SCHEDULER_INTERVAL_MS` | Dispatch interval, in milliseconds. Minimum: `5000` |

## Hosting

The bot needs an always-on process. On Ubuntu:

```bash
sudo bash deploy/install-node22.sh
sudo bash deploy/setup-ubuntu.sh
```

The `discord-bot-avisos` service starts automatically after a reboot. Announcements are stored in `/opt/discord-bot-avisos/data`.

Do not run the same token in two places at the same time.

## Troubleshooting

- **`/aviso` does not appear:** check that the bot is online, that `CLIENT_ID` and `GUILD_ID` are correct, and that your account has **Administrator**. Close and reopen Discord.
- **Daily announcement asking for a date:** use `/aviso diario`. The date exists only on `/aviso unico`.
- **The bot does not post in the channel:** allow **View Channel** and **Send Messages** for the bot role in that channel.
- **Nothing fires:** the process must be running. On the server: `systemctl status discord-bot-avisos`.

## Architecture

```
Discord ──slash /aviso──► commands.ts ──► SQLite (data/avisos.db)
                                              │
scheduler (every 20s) ◄───────────────────────┘
        │
        └──► server channel
```

| Path | Role |
| --- | --- |
| `src/discord/` | Commands, permissions, and Discord registration |
| `src/domain/` | Validation, time, and next dispatch |
| `src/db/` | SQLite persistence |
| `src/scheduler/` | Finds due announcements and sends the message |
| `deploy/` | Node 22 install and `systemd` service |
| `tests/` | Unit tests |

## Security

- The token stays only in `.env`.
- Announcement commands require **Administrator**, and the bot checks again when the command runs.
- Each server can only see and change its own announcements.
