import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PermissionFlagsBits, PermissionsBitField } from "discord.js";
import { isAdministrator } from "../src/discord/permissions.js";

describe("isAdministrator", () => {
  it("aceita membro com permissão de administrador", () => {
    const permissions = new PermissionsBitField(PermissionFlagsBits.Administrator);
    assert.equal(isAdministrator({ permissions }), true);
  });

  it("recusa membro sem administrador", () => {
    const permissions = new PermissionsBitField(PermissionFlagsBits.SendMessages);
    assert.equal(isAdministrator({ permissions }), false);
  });

  it("recusa permissões em texto cru", () => {
    assert.equal(isAdministrator({ permissions: "8" }), false);
  });
});
