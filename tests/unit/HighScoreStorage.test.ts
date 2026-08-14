import { describe, expect, it } from "vitest";
import { HighScoreStorage } from "../../src/storage/HighScoreStorage";

const settings = { mode: "scoreAttack", difficulty: "normal" } as const;

describe("HighScoreStorage", () => {
  it("continues to keep the session score when browser storage throws", () => {
    const unavailableStorage = (): Storage => {
      throw new Error("Storage is unavailable");
    };
    const storage = new HighScoreStorage(unavailableStorage);

    expect(storage.saveIfHigher(settings, 12_300)).toBe(true);
    expect(storage.get(settings)).toBe(12_300);
    expect(storage.saveIfHigher(settings, 9_000)).toBe(false);
  });
});
