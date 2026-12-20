import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("carrega configuração válida", () => {
    const config = loadConfig({
      DISCORD_TOKEN: "token",
      CLIENT_ID: "123",
      TZ: "America/Sao_Paulo",
    });
    assert.equal(config.clientId, "123");
    assert.equal(config.timezone, "America/Sao_Paulo");
    assert.equal(config.guildId, null);
  });

  it("falha sem token", () => {
    assert.throws(() => loadConfig({ CLIENT_ID: "123" }), /DISCORD_TOKEN/);
  });
});
