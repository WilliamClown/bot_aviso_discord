# Bot de Avisos Discord

**Avisos no horário certo. Sem planilha, sem lembrete manual.**

Bot para o administrador cadastrar uma mensagem e o horário de disparo. O aviso pode sair **uma vez** ou **todos os dias**, em um ou mais horários.

[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-77DD77?logo=node.js&logoColor=white)](https://nodejs.org/)
[![discord.js](https://img.shields.io/badge/discord.js-14-5865F2?logo=discord&logoColor=white)](https://discord.js.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[English](README.md) · **Português (BR)**

[Início rápido](#início-rápido) ·
[Uso](#uso) ·
[Configuração](#configuração) ·
[Hospedagem](#hospedagem) ·
[Solução de problemas](#solução-de-problemas)

---

## Por quê

Avisos de reunião, abertura e lembrete costumam depender de alguém lembrar de postar. Este bot guarda a mensagem, o canal e o horário, e dispara sozinho.

- **Só administrador** cria, pausa ou apaga aviso. O bot usa a permissão **Administrador** do Discord.
- **Diário sem data.** `/aviso diario` pede só mensagem, horário e canal.
- **Único com data.** `/aviso unico` pede também o dia, no formato `DD/MM/AAAA`.
- **Fica gravado.** Os avisos sobrevivem a reinício, em SQLite.

## Recursos

- Comandos slash em português: diário, único, listar, pausar, retomar e excluir.
- Vários horários no mesmo aviso diário, por exemplo `08:00,12:00,18:00`.
- Fuso padrão `America/Sao_Paulo`.
- Persistência local com `node:sqlite`.
- Serviço `systemd` para deixar o bot ligado em um servidor Ubuntu.
- Testes unitários do agendamento, da validação e da permissão de canal.

## Início rápido

Requisitos: **Node.js >= 22** e **Git**.

```bash
git clone https://github.com/WilliamClown/bot_aviso_discord.git
cd bot_aviso_discord
copy .env.example .env
npm install
npm test
npm start
```

No Linux ou macOS, use `cp .env.example .env` no lugar de `copy`.

> **Windows:** se o PowerShell disser `npm.ps1 cannot be loaded because running scripts is disabled`, use `npm.cmd` (`npm.cmd install`, `npm.cmd start`).

### Criar o bot no Discord

1. Abra o [Discord Developer Portal](https://discord.com/developers/applications) e crie uma aplicação.
2. Em **Bot**, copie o token.
3. Em **OAuth2 → URL Generator**, marque `bot` e `applications.commands`.
4. Permissões do bot: `View Channels`, `Send Messages` e `Embed Links`.
5. Abra a URL gerada e adicione o bot ao servidor.
6. Copie o **Application ID** e o **ID do servidor**.

Preencha o `.env` com `DISCORD_TOKEN=seu token aqui`, além de `CLIENT_ID` e `GUILD_ID`. O `GUILD_ID` faz os comandos aparecerem na hora.

## Uso

Só quem tem permissão de **Administrador** vê e usa estes comandos.

| Comando | O que faz |
| --- | --- |
| `/aviso diario` | Cria um aviso que se repete todos os dias, sem data |
| `/aviso unico` | Cria um aviso único, com data e horário |
| `/aviso listar` | Lista os avisos do servidor e o ID de cada um |
| `/aviso pausar` | Pausa um aviso pelo ID |
| `/aviso retomar` | Retoma um aviso pausado |
| `/aviso excluir` | Apaga um aviso pelo ID |

Aviso diário:

```
/aviso diario mensagem: Bom dia, equipe! horario: 08:00,12:00,18:00 canal: #avisos
```

Aviso único:

```
/aviso unico mensagem: Reunião às 20h horario: 20:00 data: 25/12/2026 canal: #avisos
```

| Script | O que faz |
| --- | --- |
| `npm start` | Sobe o bot |
| `npm run dev` | Sobe o bot e recarrega ao salvar |
| `npm run build` | Gera `dist/` |
| `npm run start:prod` | Sobe a versão compilada |
| `npm test` | Roda os testes unitários |
| `npm run typecheck` | Confere os tipos |

Horários usam o fuso `TZ`. Formato da hora: `HH:MM`. Formato da data: `DD/MM/AAAA`.

Se o bot estiver desligado na hora de um aviso único, ele ainda envia se voltar em até 1 hora. Depois disso o aviso expira. Aviso diário perdido não é reenviado em lote: o bot agenda o próximo horário futuro.

## Configuração

Copie `.env.example` para `.env`. O `.env` não entra no Git.

| Variável | Efeito |
| --- | --- |
| `DISCORD_TOKEN` | Token do bot |
| `CLIENT_ID` | Application ID |
| `GUILD_ID` | ID do servidor. Com ele, os comandos aparecem na hora |
| `TZ` | Fuso dos horários. Padrão: `America/Sao_Paulo` |
| `DATABASE_PATH` | Caminho do SQLite. Padrão: `data/avisos.db` |
| `SCHEDULER_INTERVAL_MS` | Intervalo do disparo, em milissegundos. Mínimo: `5000` |

## Hospedagem

O bot precisa de um processo sempre ligado. Em Ubuntu:

```bash
sudo bash deploy/install-node22.sh
sudo bash deploy/setup-ubuntu.sh
```

O serviço `discord-bot-avisos` sobe sozinho depois de reiniciar a máquina. Os avisos ficam em `/opt/discord-bot-avisos/data`.

Não rode o mesmo token em dois lugares ao mesmo tempo.

## Solução de problemas

- **`/aviso` não aparece:** confira se o bot está online, se `CLIENT_ID` e `GUILD_ID` estão certos e se a sua conta tem **Administrador**. Feche e abra o Discord.
- **Aviso diário pedindo data:** use `/aviso diario`. A data só existe em `/aviso unico`.
- **O bot não envia no canal:** permita **Ver canal** e **Enviar mensagens** para o cargo do bot nesse canal.
- **Nada dispara:** o processo precisa estar rodando. No servidor: `systemctl status discord-bot-avisos`.

## Arquitetura

```
Discord ──slash /aviso──► commands.ts ──► SQLite (data/avisos.db)
                                              │
scheduler (a cada 20s) ◄──────────────────────┘
        │
        └──► canal do servidor
```

| Caminho | Papel |
| --- | --- |
| `src/discord/` | Comandos, permissões e registro no Discord |
| `src/domain/` | Validação, horário e próximo disparo |
| `src/db/` | Persistência SQLite |
| `src/scheduler/` | Busca avisos vencidos e envia a mensagem |
| `deploy/` | Instalação do Node 22 e serviço `systemd` |
| `tests/` | Testes unitários |

## Segurança

- O token fica só no `.env`.
- Comandos de aviso exigem **Administrador**, e o bot confere de novo na hora de executar.
- Cada servidor só vê e altera os próprios avisos.
