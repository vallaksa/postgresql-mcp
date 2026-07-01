import { describe, expect, it } from "vitest";
import { isAuthorizedRequest, resolveTransportMode } from "./config.js";

describe("resolveTransportMode", () => {
  it("defaults to stdio", () => {
    expect(resolveTransportMode([])).toBe("stdio");
  });

  it("reads http subcommand", () => {
    expect(resolveTransportMode(["http"])).toBe("http");
  });

  it("ignores postgres URL args", () => {
    expect(resolveTransportMode(["postgresql://user@localhost/db", "stdio"])).toBe(
      "stdio",
    );
  });

  it("reads MCP_TRANSPORT env", () => {
    process.env.MCP_TRANSPORT = "http";
    expect(resolveTransportMode([])).toBe("http");
    delete process.env.MCP_TRANSPORT;
  });
});

describe("isAuthorizedRequest", () => {
  it("allows all requests when api key is unset", () => {
    expect(isAuthorizedRequest(undefined, undefined)).toBe(true);
  });

  it("validates bearer token", () => {
    expect(isAuthorizedRequest("Bearer secret", "secret")).toBe(true);
    expect(isAuthorizedRequest("Bearer wrong", "secret")).toBe(false);
  });
});
