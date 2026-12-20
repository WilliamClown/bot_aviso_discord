import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PermissionFlagsBits, PermissionsBitField } from "discord.js";
import { evaluateBotChannelAccess } from "../src/discord/channel-access.js";

describe("evaluateBotChannelAccess", () => {
  it("não trata permissão desconhecida como bloqueio", () => {
    assert.equal(evaluateBotChannelAccess(null), "unknown");
  });

  it("aceita ver canal e enviar mensagens", () => {
    const permissions = new PermissionsBitField([
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
    ]);
    assert.equal(evaluateBotChannelAccess(permissions), "ok");
  });

  it("aceita administrador mesmo sem flags explícitas", () => {
    const permissions = new PermissionsBitField(PermissionFlagsBits.Administrator);
    assert.equal(evaluateBotChannelAccess(permissions), "ok");
  });

  it("nega quando falta enviar mensagens", () => {
    const permissions = new PermissionsBitField(PermissionFlagsBits.ViewChannel);
    assert.equal(evaluateBotChannelAccess(permissions), "denied");
  });
});
