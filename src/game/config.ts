import type { Difficulty } from "./types";

export const BOARD_WIDTH = 1200;
export const BOARD_HEIGHT = 675;
export const FIXED_STEP_SECONDS = 1 / 120;
export const MAX_STEPS_PER_FRAME = 8;
export const MAX_COLLISIONS_PER_STEP = 4;
export const MAX_PADDLE_FRAME_SECONDS = 1 / 30;

export const INITIAL_LIVES = 3;
export const COUNTDOWN_MILLISECONDS = 3_000;
export const SCORE_ATTACK_MILLISECONDS = 120_000;

export const BALL_RADIUS = 9;
export const PADDLE_Y = 620;
export const PADDLE_HEIGHT = 16;
export const KEYBOARD_PADDLE_SPEED = 920;
export const POINTER_PADDLE_SPEED = 2_400;
export const MAX_PADDLE_BOUNCE_ANGLE_DEGREES = 65;
export const MAX_PADDLE_MOVEMENT_ANGLE_DEGREES = 10;

export const BLOCK_COLUMNS = 30;
export const BLOCK_ROWS = 8;
export const BLOCK_LEFT = 45;
export const BLOCK_TOP = 78;
export const BLOCK_RIGHT = 45;
export const BLOCK_GAP_X = 3;
export const BLOCK_GAP_Y = 5;
export const BLOCK_HEIGHT = 23;

export const DIFFICULTY_SETTINGS: Record<
  Difficulty,
  { label: string; ballSpeed: number; paddleWidth: number }
> = {
  easy: {
    label: "かんたん",
    ballSpeed: 420,
    paddleWidth: 200,
  },
  normal: {
    label: "ふつう",
    ballSpeed: 520,
    paddleWidth: 160,
  },
  hard: {
    label: "むずかしい",
    ballSpeed: 640,
    paddleWidth: 124,
  },
};

export const BLOCK_COLORS = [
  "#d9c8ff",
  "#c8a8ff",
  "#b486ff",
  "#9965f4",
  "#7c4bd9",
  "#6738bd",
  "#532c9b",
  "#42257c",
];

export function getStageSpeedMultiplier(stage: number): number {
  const normalizedStage = Math.max(1, Math.floor(stage));
  return Math.min(1 + (normalizedStage - 1) * 0.05, 1.35);
}

export function getBallSpeed(difficulty: Difficulty, stage: number): number {
  return DIFFICULTY_SETTINGS[difficulty].ballSpeed * getStageSpeedMultiplier(stage);
}
