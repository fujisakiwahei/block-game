import { describe, expect, it } from "vitest";
import { createBlocks } from "../../src/game/blocks";
import { BLOCK_COLUMNS, BLOCK_ROWS } from "../../src/game/config";

describe("block layout", () => {
  it("creates a 30 by 8 grid with stable identifiers", () => {
    const blocks = createBlocks(1_000);

    expect(blocks).toHaveLength(BLOCK_COLUMNS * BLOCK_ROWS);
    expect(new Set(blocks.map((block) => block.id)).size).toBe(blocks.length);
    expect(blocks.every((block) => block.isAlive && block.spawnedAt === 1_000)).toBe(true);
  });
});
