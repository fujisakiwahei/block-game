import {
  BLOCK_COLUMNS,
  BLOCK_ROWS,
  BOARD_HEIGHT,
  BOARD_WIDTH,
} from "../game/config";
import type { GameSession, GameState, VisualEffect } from "../game/types";

const BLOCK_ROW_ENTRANCE_DELAY_MILLISECONDS = 35;
const BLOCK_COLUMN_ENTRANCE_DELAY_MILLISECONDS = 7;
const BLOCK_ENTRANCE_DURATION_MILLISECONDS = 260;

interface Particle {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  age: number;
  lifetime: number;
  size: number;
  color: string;
}

interface TrailPoint {
  x: number;
  y: number;
}

export class CanvasRenderer {
  private readonly staticContext: CanvasRenderingContext2D;
  private readonly dynamicContext: CanvasRenderingContext2D;
  private readonly reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly particles: Particle[] = [];
  private readonly trail: TrailPoint[] = [];
  private lastRenderedAt: number | null = null;
  private staticLayerNeedsRedraw = true;
  private blockEntranceWasAnimating = false;

  constructor(
    private readonly staticCanvas: HTMLCanvasElement,
    private readonly dynamicCanvas: HTMLCanvasElement,
  ) {
    const staticContext = staticCanvas.getContext("2d", {
      alpha: false,
    });
    const dynamicContext = dynamicCanvas.getContext("2d");
    if (staticContext === null || dynamicContext === null) {
      throw new Error("Canvas 2D contexts are not available.");
    }

    this.staticContext = staticContext;
    this.dynamicContext = dynamicContext;
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  render(session: GameSession | null, state: GameState, now: number): void {
    const deltaSeconds = this.getRenderDelta(now);

    if (session === null) {
      this.particles.length = 0;
      this.trail.length = 0;
      this.drawBackground();
      this.drawMenuBackdrop(now);
      this.clearDynamicLayer();
      this.staticLayerNeedsRedraw = true;
      this.blockEntranceWasAnimating = false;
      return;
    }

    this.updateParticles(deltaSeconds);
    const blockEntranceIsAnimating = this.isBlockEntranceAnimating(session, now);
    if (
      this.staticLayerNeedsRedraw ||
      blockEntranceIsAnimating ||
      this.blockEntranceWasAnimating
    ) {
      this.drawBackground();
      this.drawBlocks(session, now);
      this.staticLayerNeedsRedraw = false;
    }
    this.blockEntranceWasAnimating = blockEntranceIsAnimating;

    this.clearDynamicLayer();
    this.drawPaddle(session);
    this.updateAndDrawTrail(session, state);
    this.drawBall(session);
    this.drawParticles();
  }

  handleEffects(effects: readonly VisualEffect[]): void {
    for (const effect of effects) {
      if (effect.type === "blockDestroyed" && !this.reducedMotionQuery.matches) {
        this.createBlockParticles(effect.block);
      }

      if (effect.type === "blockDestroyed" || effect.type === "stageStarted") {
        this.staticLayerNeedsRedraw = true;
      }

      if (effect.type === "miss" || effect.type === "stageStarted") {
        this.trail.length = 0;
      }
    }
  }

  private readonly resize = (): void => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(BOARD_WIDTH * pixelRatio);
    const height = Math.round(BOARD_HEIGHT * pixelRatio);
    this.staticCanvas.width = width;
    this.staticCanvas.height = height;
    this.dynamicCanvas.width = width;
    this.dynamicCanvas.height = height;
    this.staticContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.dynamicContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.staticLayerNeedsRedraw = true;
  };

  private drawBackground(): void {
    const gradient = this.staticContext.createLinearGradient(0, 0, 0, BOARD_HEIGHT);
    gradient.addColorStop(0, "#160d32");
    gradient.addColorStop(0.58, "#0f0923");
    gradient.addColorStop(1, "#0a0717");
    this.staticContext.fillStyle = gradient;
    this.staticContext.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    this.staticContext.strokeStyle = "rgba(194, 163, 255, 0.045)";
    this.staticContext.lineWidth = 1;
    for (let x = 0; x <= BOARD_WIDTH; x += 60) {
      this.staticContext.beginPath();
      this.staticContext.moveTo(x, 0);
      this.staticContext.lineTo(x, BOARD_HEIGHT);
      this.staticContext.stroke();
    }
    for (let y = 0; y <= BOARD_HEIGHT; y += 60) {
      this.staticContext.beginPath();
      this.staticContext.moveTo(0, y);
      this.staticContext.lineTo(BOARD_WIDTH, y);
      this.staticContext.stroke();
    }
  }

  private drawMenuBackdrop(now: number): void {
    const pulse = this.reducedMotionQuery.matches ? 0.35 : 0.35 + Math.sin(now / 1_100) * 0.08;
    this.staticContext.fillStyle = `rgba(166, 113, 255, ${pulse})`;
    this.staticContext.fillRect(70, 95, BOARD_WIDTH - 140, 5);

    for (let row = 0; row < 6; row += 1) {
      const alpha = 0.18 - row * 0.018;
      this.staticContext.fillStyle = `rgba(169, 122, 255, ${alpha})`;
      this.staticContext.fillRect(90, 125 + row * 35, BOARD_WIDTH - 180, 21);
    }
  }

  private drawBlocks(session: GameSession, now: number): void {
    for (const block of session.blocks) {
      if (!block.isAlive) {
        continue;
      }

      const delay =
        block.row * BLOCK_ROW_ENTRANCE_DELAY_MILLISECONDS +
        block.column * BLOCK_COLUMN_ENTRANCE_DELAY_MILLISECONDS;
      const elapsed = now - block.spawnedAt - delay;
      const progress = this.reducedMotionQuery.matches
        ? 1
        : this.clamp(elapsed / BLOCK_ENTRANCE_DURATION_MILLISECONDS, 0, 1);
      const scale = 0.78 + progress * 0.22;
      const width = block.width * scale;
      const height = block.height * scale;
      const x = block.x + (block.width - width) / 2;
      const y = block.y + (block.height - height) / 2;

      this.staticContext.save();
      this.staticContext.globalAlpha = progress;
      this.staticContext.shadowColor = block.color;
      this.staticContext.shadowBlur = 8;
      this.staticContext.fillStyle = block.color;
      this.staticContext.beginPath();
      this.staticContext.roundRect(x, y, width, height, 4);
      this.staticContext.fill();
      this.staticContext.restore();
    }
  }

  private drawPaddle(session: GameSession): void {
    const { paddle } = session;
    const gradient = this.dynamicContext.createLinearGradient(
      paddle.x,
      0,
      paddle.x + paddle.width,
      0,
    );
    gradient.addColorStop(0, "#9b68ff");
    gradient.addColorStop(0.5, "#f2eaff");
    gradient.addColorStop(1, "#9b68ff");

    this.dynamicContext.save();
    this.dynamicContext.shadowColor = "rgba(183, 132, 255, 0.8)";
    this.dynamicContext.shadowBlur = 16;
    this.dynamicContext.fillStyle = gradient;
    this.dynamicContext.beginPath();
    this.dynamicContext.roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 8);
    this.dynamicContext.fill();
    this.dynamicContext.restore();
  }

  private updateAndDrawTrail(session: GameSession, state: GameState): void {
    if (state.type !== "playing" || this.reducedMotionQuery.matches) {
      this.trail.length = 0;
      return;
    }

    this.trail.push({ ...session.ball.position });
    if (this.trail.length > 8) {
      this.trail.shift();
    }

    this.trail.forEach((point, index) => {
      const progress = (index + 1) / this.trail.length;
      this.dynamicContext.beginPath();
      this.dynamicContext.fillStyle = `rgba(231, 215, 255, ${progress * 0.16})`;
      this.dynamicContext.arc(
        point.x,
        point.y,
        session.ball.radius * progress * 0.75,
        0,
        Math.PI * 2,
      );
      this.dynamicContext.fill();
    });
  }

  private drawBall(session: GameSession): void {
    const { ball } = session;
    const gradient = this.dynamicContext.createRadialGradient(
      ball.position.x - 3,
      ball.position.y - 3,
      1,
      ball.position.x,
      ball.position.y,
      ball.radius,
    );
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.5, "#e9dfff");
    gradient.addColorStop(1, "#aa75ff");

    this.dynamicContext.save();
    this.dynamicContext.shadowColor = "#c69aff";
    this.dynamicContext.shadowBlur = 14;
    this.dynamicContext.fillStyle = gradient;
    this.dynamicContext.beginPath();
    this.dynamicContext.arc(ball.position.x, ball.position.y, ball.radius, 0, Math.PI * 2);
    this.dynamicContext.fill();
    this.dynamicContext.restore();
  }

  private createBlockParticles(block: GameSession["blocks"][number]): void {
    const centerX = block.x + block.width / 2;
    const centerY = block.y + block.height / 2;

    for (let index = 0; index < 4; index += 1) {
      const direction = (index / 4) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 55 + Math.random() * 70;
      this.particles.push({
        x: centerX,
        y: centerY,
        velocityX: Math.cos(direction) * speed,
        velocityY: Math.sin(direction) * speed,
        age: 0,
        lifetime: 0.28 + Math.random() * 0.2,
        size: 2 + Math.random() * 3,
        color: block.color,
      });
    }
  }

  private updateParticles(deltaSeconds: number): void {
    for (const particle of this.particles) {
      particle.age += deltaSeconds;
      particle.x += particle.velocityX * deltaSeconds;
      particle.y += particle.velocityY * deltaSeconds;
      particle.velocityY += 170 * deltaSeconds;
    }

    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      if (particle !== undefined && particle.age >= particle.lifetime) {
        this.particles.splice(index, 1);
      }
    }
  }

  private drawParticles(): void {
    for (const particle of this.particles) {
      const opacity = 1 - particle.age / particle.lifetime;
      this.dynamicContext.save();
      this.dynamicContext.globalAlpha = opacity;
      this.dynamicContext.fillStyle = particle.color;
      this.dynamicContext.fillRect(particle.x, particle.y, particle.size, particle.size);
      this.dynamicContext.restore();
    }
  }

  private clearDynamicLayer(): void {
    this.dynamicContext.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  }

  private isBlockEntranceAnimating(session: GameSession, now: number): boolean {
    if (this.reducedMotionQuery.matches) {
      return false;
    }

    const firstBlock = session.blocks[0];
    if (firstBlock === undefined) {
      return false;
    }

    const finalBlockDelay =
      (BLOCK_ROWS - 1) * BLOCK_ROW_ENTRANCE_DELAY_MILLISECONDS +
      (BLOCK_COLUMNS - 1) * BLOCK_COLUMN_ENTRANCE_DELAY_MILLISECONDS;
    return (
      now - firstBlock.spawnedAt <
      finalBlockDelay + BLOCK_ENTRANCE_DURATION_MILLISECONDS
    );
  }

  private getRenderDelta(now: number): number {
    if (this.lastRenderedAt === null) {
      this.lastRenderedAt = now;
      return 0;
    }

    const deltaSeconds = Math.min((now - this.lastRenderedAt) / 1_000, 0.05);
    this.lastRenderedAt = now;
    return deltaSeconds;
  }

  private clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(Math.max(value, minimum), maximum);
  }
}
