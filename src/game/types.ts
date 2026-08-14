export type GameMode = "scoreAttack" | "endless";

export type Difficulty = "easy" | "normal" | "hard";

export interface GameSettings {
  mode: GameMode;
  difficulty: Difficulty;
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface Ball {
  position: Vector2;
  velocity: Vector2;
  radius: number;
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  height: number;
  velocityX: number;
}

export interface Block {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  row: number;
  column: number;
  color: string;
  isAlive: boolean;
  spawnedAt: number;
}

export interface GameSession {
  settings: GameSettings;
  score: number;
  lives: number;
  stage: number;
  comboCount: number;
  ball: Ball;
  paddle: Paddle;
  blocks: Block[];
  serveCount: number;
  scoreAttackStartedAt: number | null;
}

export type GameState =
  | { type: "menu" }
  | {
      type: "countdown";
      reason: "start" | "miss" | "stage";
      endsAt: number;
    }
  | { type: "playing" }
  | {
      type: "gameOver";
      reason: "lives" | "time";
      isNewHighScore: boolean;
    };

export type PhysicsEvent =
  | { type: "blocksDestroyed"; blockIds: string[] }
  | { type: "paddleHit" }
  | { type: "ballLost" };

export interface PhysicsResult {
  ball: Ball;
  events: PhysicsEvent[];
}

export type VisualEffect =
  | { type: "blockDestroyed"; block: Block }
  | { type: "comboIncreased" }
  | { type: "miss" }
  | { type: "stageStarted" };

export interface InputSnapshot {
  keyboardDirection: -1 | 0 | 1;
  pointerTargetX: number | null;
}
