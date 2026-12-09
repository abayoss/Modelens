import { describe, expect, it } from "vitest";
import { isCanonicalType, mapToCanonicalType } from "../../src/core";

describe("mapToCanonicalType", () => {
  it("maps Mongoose source types onto the display vocabulary", () => {
    expect(mapToCanonicalType("String")).toBe("string");
    expect(mapToCanonicalType("Number")).toBe("int");
    expect(mapToCanonicalType("Boolean")).toBe("boolean");
    expect(mapToCanonicalType("ObjectId")).toBe("string");
  });

  it("never returns free-form text", () => {
    expect(mapToCanonicalType("CustomId")).toBe("unknown");
    expect(mapToCanonicalType("MyWeirdType")).toBe("unknown");
    expect(mapToCanonicalType("")).toBe("unknown");
  });

  it("isCanonicalType gates the closed set", () => {
    expect(isCanonicalType("string")).toBe(true);
    expect(isCanonicalType("unsupported")).toBe(false);
  });
});
