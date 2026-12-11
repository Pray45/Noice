import { describe, expect, it } from "vitest";
import { contrastTextFor } from "./theme";

describe("accent contrast", () => {
  it("uses dark text for a light accent", () => expect(contrastTextFor("#ffffff")).toBe("dark"));
  it("uses light text for a dark accent", () => expect(contrastTextFor("#000000")).toBe("light"));
  it("falls back safely for invalid colours", () => expect(contrastTextFor("invalid")).toBe("light"));
});
