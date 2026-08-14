import { describe, expect, it } from "vitest";
import { getBallSpeed, getStageSpeedMultiplier } from "../../src/game/config";

describe("stage speed", () => {
  it("increases by five percentage points for each cleared stage", () => {
    expect(getStageSpeedMultiplier(1)).toBe(1);
    expect(getStageSpeedMultiplier(2)).toBe(1.05);
    expect(getStageSpeedMultiplier(5)).toBe(1.2);
  });

  it("stops increasing at 135 percent", () => {
    expect(getStageSpeedMultiplier(8)).toBe(1.35);
    expect(getStageSpeedMultiplier(30)).toBe(1.35);
    expect(getBallSpeed("hard", 30)).toBe(640 * 1.35);
  });
});
