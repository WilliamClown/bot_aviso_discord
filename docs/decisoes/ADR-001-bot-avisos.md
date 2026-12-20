# ADR-001: Bot de avisos agendados no Discord

## Status
Accepted

## Context
O administrador precisa cadastrar uma mensagem e o horário de disparo, escolhendo envio único ou diário em um ou mais horários.

## Decision
- TypeScript + discord.js, comandos slash `/aviso`.
- Persistência local com `node:sqlite` em `data/avisos.db`.
- Fuso padrão `America/Sao_Paulo`.
- Somente membros com permissão de Administrador gerenciam avisos; o handler confere de novo, porque o Discord permite sobrescrever o padrão do comando.
- Scheduler a cada 20s. Aviso único atrasado mais de 1 hora expira. Aviso diário perdido avança para o próximo horário futuro.

## Consequences
O bot precisa ficar ligado para disparar. Não há painel web: a operação inteira acontece no Discord.
