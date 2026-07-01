import { describe, expect, it } from "vitest";
import { clampRowLimit, isReadOnlySql } from "./sql.js";

describe("isReadOnlySql", () => {
  it("allows SELECT", () => {
    expect(isReadOnlySql("SELECT * FROM runs")).toBe(true);
  });

  it("allows WITH ... SELECT", () => {
    expect(isReadOnlySql("WITH recent AS (SELECT 1) SELECT * FROM recent")).toBe(
      true,
    );
  });

  it("rejects INSERT", () => {
    expect(isReadOnlySql("INSERT INTO runs VALUES (1)")).toBe(false);
  });

  it("rejects DELETE hidden after comment", () => {
    expect(isReadOnlySql("SELECT 1; DELETE FROM runs")).toBe(false);
  });

  it("rejects empty SQL", () => {
    expect(isReadOnlySql("   ")).toBe(false);
  });
});

describe("clampRowLimit", () => {
  it("defaults invalid limits to 100", () => {
    expect(clampRowLimit(0, 1000)).toBe(100);
  });

  it("caps at maxRows", () => {
    expect(clampRowLimit(5000, 1000)).toBe(1000);
  });
});
