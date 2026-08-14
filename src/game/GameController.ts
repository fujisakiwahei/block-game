import { createBlocks } from "./blocks";
import {
  BALL_RADIUS,
  BOARD_WIDTH,
  COUNTDOWN_MILLISECONDS,
  DIFFICULTY_SETTINGS,
  INITIAL_LIVES,
  KEYBOARD_PADDLE_SPEED,
  PADDLE_HEIGHT,
  PADDLE_Y,
  POINTER_PADDLE_SPEED,
  SCORE_ATTACK_MILLISECONDS,
  getBallSpeed,
} from "./config";
import { PhysicsEngine } from "./PhysicsEngine";
import { getBlockScore } from "./scoring";
import type {
  GameSession,
  GameSettings,
  GameState,
  InputSnapshot,
  VisualEffect,
} from "./types";
import type { HighScoreStorage } from "../storage/HighScoreStorage";

export class GameController {
  private currentState: GameState = { type: "menu" };
  private currentSession: GameSession | null = null;
  private readonly visualEffects: VisualEffect[] = [];

  constructor(
    private readonly physicsEngine: PhysicsEngine,
    private readonly highScoreStorage: HighScoreStorage,
  ) {}

  get state(): GameState {
    return this.currentState;
  }

  get session(): GameSession | null {
    return this.currentSession;
  }

  start(settings: GameSettings, now: number): void {
    const difficulty = DIFFICULTY_SETTINGS[settings.difficulty];
    const paddle = {
      x: (BOARD_WIDTH - difficulty.paddleWidth) / 2,
      y: PADDLE_Y,
      width: difficulty.paddleWidth,
      height: PADDLE_HEIGHT,
      velocityX: 0,
    };

    this.currentSession = {
      settings,
      score: 0,
      lives: INITIAL_LIVES,
      stage: 1,
      comboCount: 0,
      ball: {
        position: { x: BOARD_WIDTH / 2, y: PADDLE_Y - BALL_RADIUS - 3 },
        velocity: { x: 0, y: 0 },
        radius: BALL_RADIUS,
      },
      paddle,
      blocks: createBlocks(now),
      serveCount: 0,
      scoreAttackStartedAt: null,
    };
    this.currentState = {
      type: "countdown",
      reason: "start",
      endsAt: now + COUNTDOWN_MILLISECONDS,
    };
    this.visualEffects.length = 0;
    this.visualEffects.push({ type: "stageStarted" });
  }

  retry(now: number): void {
    const settings = this.currentSession?.settings;
    if (settings !== undefined) {
      this.start(settings, now);
    }
  }

  returnToMenu(): void {
    this.currentState = { type: "menu" };
    this.currentSession = null;
    this.visualEffects.length = 0;
  }

  updatePaddleInput(deltaSeconds: number, input: InputSnapshot): void {
    const session = this.currentSession;
    if (
      session === null ||
      (this.currentState.type !== "countdown" && this.currentState.type !== "playing")
    ) {
      return;
    }

    this.updatePaddle(session, input, deltaSeconds);
    if (this.currentState.type === "countdown") {
      this.attachBallToPaddle(session);
    }
  }

  update(deltaSeconds: number, now: number): void {
    const session = this.currentSession;
    if (session === null || this.currentState.type === "menu" || this.currentState.type === "gameOver") {
      return;
    }

    if (this.currentState.type === "countdown") {
      this.attachBallToPaddle(session);
      if (this.hasScoreAttackExpired(session, now)) {
        this.finishGame("time");
        return;
      }
      if (now >= this.currentState.endsAt) {
        this.launchBall(session, now);
      }
      return;
    }

    if (this.hasScoreAttackExpired(session, now)) {
      this.finishGame("time");
      return;
    }

    const physicsResult = this.physicsEngine.update(
      session.ball,
      session.paddle,
      session.blocks,
      deltaSeconds,
    );
    session.ball = physicsResult.ball;

    for (const event of physicsResult.events) {
      if (event.type === "blocksDestroyed") {
        this.destroyBlocks(session, event.blockIds);
      }

      if (event.type === "paddleHit") {
        session.comboCount = 0;
      }

      if (event.type === "ballLost") {
        this.handleBallLost(session, now);
        return;
      }
    }

    if (session.blocks.every((block) => !block.isAlive)) {
      this.startNextStage(session, now);
    }
  }

  getRemainingMilliseconds(now: number): number | null {
    const session = this.currentSession;
    if (session === null || session.settings.mode !== "scoreAttack") {
      return null;
    }

    if (session.scoreAttackStartedAt === null) {
      return SCORE_ATTACK_MILLISECONDS;
    }

    return Math.max(0, SCORE_ATTACK_MILLISECONDS - (now - session.scoreAttackStartedAt));
  }

  getHighScore(settings: GameSettings): number {
    return this.highScoreStorage.get(settings);
  }

  consumeVisualEffects(): VisualEffect[] {
    return this.visualEffects.splice(0);
  }

  private launchBall(session: GameSession, now: number): void {
    const speed = getBallSpeed(session.settings.difficulty, session.stage);
    const horizontalDirection = session.serveCount % 2 === 0 ? 1 : -1;
    const launchAngleRadians = (60 * Math.PI) / 180;
    session.ball.velocity = {
      x: Math.cos(launchAngleRadians) * speed * horizontalDirection,
      y: -Math.sin(launchAngleRadians) * speed,
    };
    session.serveCount += 1;

    if (session.settings.mode === "scoreAttack" && session.scoreAttackStartedAt === null) {
      session.scoreAttackStartedAt = now;
    }

    this.currentState = { type: "playing" };
  }

  private updatePaddle(
    session: GameSession,
    input: InputSnapshot,
    deltaSeconds: number,
  ): void {
    if (deltaSeconds <= 0) {
      return;
    }

    const paddle = session.paddle;
    const previousX = paddle.x;

    if (input.pointerTargetX !== null) {
      const targetX = this.clamp(input.pointerTargetX - paddle.width / 2, 0, BOARD_WIDTH - paddle.width);
      const maximumMovement = POINTER_PADDLE_SPEED * deltaSeconds;
      const movement = this.clamp(targetX - paddle.x, -maximumMovement, maximumMovement);
      paddle.x += movement;
    } else {
      paddle.x += input.keyboardDirection * KEYBOARD_PADDLE_SPEED * deltaSeconds;
      paddle.x = this.clamp(paddle.x, 0, BOARD_WIDTH - paddle.width);
    }

    paddle.velocityX = deltaSeconds > 0 ? (paddle.x - previousX) / deltaSeconds : 0;
  }

  private attachBallToPaddle(session: GameSession): void {
    session.ball.position = {
      x: session.paddle.x + session.paddle.width / 2,
      y: session.paddle.y - session.ball.radius - 3,
    };
    session.ball.velocity = { x: 0, y: 0 };
  }

  private destroyBlocks(session: GameSession, blockIds: readonly string[]): void {
    for (const blockId of blockIds) {
      const block = session.blocks.find((candidate) => candidate.id === blockId);
      if (block === undefined || !block.isAlive) {
        continue;
      }

      block.isAlive = false;
      session.comboCount += 1;
      session.score += getBlockScore(session.comboCount);
      this.visualEffects.push({ type: "blockDestroyed", block: { ...block } });
      this.visualEffects.push({ type: "comboIncreased" });
    }
  }

  private handleBallLost(session: GameSession, now: number): void {
    session.lives -= 1;
    session.comboCount = 0;
    this.visualEffects.push({ type: "miss" });

    if (session.lives <= 0) {
      this.finishGame("lives");
      return;
    }

    this.attachBallToPaddle(session);
    this.currentState = {
      type: "countdown",
      reason: "miss",
      endsAt: now + COUNTDOWN_MILLISECONDS,
    };
  }

  private startNextStage(session: GameSession, now: number): void {
    session.stage += 1;
    session.comboCount = 0;
    session.blocks = createBlocks(now);
    this.attachBallToPaddle(session);
    this.currentState = {
      type: "countdown",
      reason: "stage",
      endsAt: now + COUNTDOWN_MILLISECONDS,
    };
    this.visualEffects.push({ type: "stageStarted" });
  }

  private hasScoreAttackExpired(session: GameSession, now: number): boolean {
    if (session.settings.mode !== "scoreAttack" || session.scoreAttackStartedAt === null) {
      return false;
    }

    return now - session.scoreAttackStartedAt >= SCORE_ATTACK_MILLISECONDS;
  }

  private finishGame(reason: "lives" | "time"): void {
    const session = this.currentSession;
    if (session === null) {
      return;
    }

    const isNewHighScore = this.highScoreStorage.saveIfHigher(session.settings, session.score);
    this.currentState = { type: "gameOver", reason, isNewHighScore };
  }

  private clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(Math.max(value, minimum), maximum);
  }
}
