import { describe, expect, it } from "vitest";
import { getBlockScore, getComboMultiplier } from "../../src/game/scoring";

describe("combo scoring", () => {
  it("doubles the multiplier through the fifth destroyed block", () => {
    expect([1, 2, 3, 4, 5].map(getComboMultiplier)).toEqual([1, 2, 4, 8, 16]);
  });

  it("caps the multiplier at 32 from the sixth block", () => {
    expect(getComboMultiplier(6)).toBe(32);
    expect(getComboMultiplier(20)).toBe(32);
    expect(getBlockScore(20)).toBe(3_200);
  });
});
