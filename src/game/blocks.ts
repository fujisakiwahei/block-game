import {
  BLOCK_COLORS,
  BLOCK_COLUMNS,
  BLOCK_GAP_X,
  BLOCK_GAP_Y,
  BLOCK_HEIGHT,
  BLOCK_LEFT,
  BLOCK_RIGHT,
  BLOCK_ROWS,
  BLOCK_TOP,
  BOARD_WIDTH,
} from "./config";
import type { Block } from "./types";

export function createBlocks(spawnedAt: number): Block[] {
  const availableWidth = BOARD_WIDTH - BLOCK_LEFT - BLOCK_RIGHT;
  const gapsWidth = BLOCK_GAP_X * (BLOCK_COLUMNS - 1);
  const blockWidth = (availableWidth - gapsWidth) / BLOCK_COLUMNS;
  const blocks: Block[] = [];

  for (let row = 0; row < BLOCK_ROWS; row += 1) {
    for (let column = 0; column < BLOCK_COLUMNS; column += 1) {
      blocks.push({
        id: `block-${row}-${column}`,
        x: BLOCK_LEFT + column * (blockWidth + BLOCK_GAP_X),
        y: BLOCK_TOP + row * (BLOCK_HEIGHT + BLOCK_GAP_Y),
        width: blockWidth,
        height: BLOCK_HEIGHT,
        row,
        column,
        color: BLOCK_COLORS[row] ?? BLOCK_COLORS[0] ?? "#b486ff",
        isAlive: true,
        spawnedAt,
      });
    }
  }

  return blocks;
}
