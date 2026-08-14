const BASE_BLOCK_SCORE = 100;
const MAX_COMBO_MULTIPLIER = 32;

export function getComboMultiplier(comboCount: number): number {
  if (comboCount <= 0) {
    return 1;
  }

  return Math.min(2 ** (comboCount - 1), MAX_COMBO_MULTIPLIER);
}

export function getBlockScore(comboCount: number): number {
  return BASE_BLOCK_SCORE * getComboMultiplier(comboCount);
}
