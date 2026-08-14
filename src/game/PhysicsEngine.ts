import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  KEYBOARD_PADDLE_SPEED,
  MAX_COLLISIONS_PER_STEP,
  MAX_PADDLE_BOUNCE_ANGLE_DEGREES,
  MAX_PADDLE_MOVEMENT_ANGLE_DEGREES,
} from "./config";
import type {
  Ball,
  Block,
  Paddle,
  PhysicsEvent,
  PhysicsResult,
  Vector2,
} from "./types";

const COLLISION_EPSILON = 0.000_001;
const POSITION_NUDGE = 0.01;

interface CollisionCandidate {
  time: number;
  normalX: -1 | 0 | 1;
  normalY: -1 | 0 | 1;
  blockId?: string;
  type: "surface" | "paddle" | "lost";
}

interface CollisionGroup {
  time: number;
  normalX: -1 | 0 | 1;
  normalY: -1 | 0 | 1;
  blockIds: string[];
  hitsPaddle: boolean;
  losesBall: boolean;
}

interface AxisTimes {
  entry: number;
  exit: number;
}

export class PhysicsEngine {
  update(ball: Ball, paddle: Paddle, blocks: readonly Block[], deltaSeconds: number): PhysicsResult {
    const nextBall: Ball = {
      position: { ...ball.position },
      velocity: { ...ball.velocity },
      radius: ball.radius,
    };
    const events: PhysicsEvent[] = [];
    const destroyedBlockIds = new Set<string>();
    let remainingSeconds = deltaSeconds;

    for (
      let collisionCount = 0;
      collisionCount < MAX_COLLISIONS_PER_STEP && remainingSeconds > COLLISION_EPSILON;
      collisionCount += 1
    ) {
      const collision = this.findEarliestCollision(
        nextBall,
        paddle,
        blocks,
        destroyedBlockIds,
        remainingSeconds,
      );

      if (collision === null) {
        this.moveBall(nextBall, remainingSeconds);
        remainingSeconds = 0;
        break;
      }

      this.moveBall(nextBall, Math.max(0, collision.time));
      remainingSeconds -= Math.max(0, collision.time);

      if (collision.losesBall) {
        events.push({ type: "ballLost" });
        remainingSeconds = 0;
        break;
      }

      if (collision.blockIds.length > 0) {
        collision.blockIds.forEach((blockId) => destroyedBlockIds.add(blockId));
        events.push({ type: "blocksDestroyed", blockIds: collision.blockIds });
      }

      if (collision.hitsPaddle) {
        nextBall.velocity = this.getPaddleBounceVelocity(nextBall, paddle);
        events.push({ type: "paddleHit" });
      } else {
        if (collision.normalX !== 0) {
          nextBall.velocity.x *= -1;
        }
        if (collision.normalY !== 0) {
          nextBall.velocity.y *= -1;
        }
      }

      nextBall.position.x += collision.normalX * POSITION_NUDGE;
      nextBall.position.y += collision.normalY * POSITION_NUDGE;
    }

    return { ball: nextBall, events };
  }

  private findEarliestCollision(
    ball: Ball,
    paddle: Paddle,
    blocks: readonly Block[],
    destroyedBlockIds: ReadonlySet<string>,
    maximumTime: number,
  ): CollisionGroup | null {
    const candidates = [
      ...this.getWallCandidates(ball, maximumTime),
      ...this.getPaddleCandidates(ball, paddle, maximumTime),
      ...this.getBlockCandidates(ball, blocks, destroyedBlockIds, maximumTime),
      ...this.getLossCandidates(ball, maximumTime),
    ];

    if (candidates.length === 0) {
      return null;
    }

    const earliestTime = Math.min(...candidates.map((candidate) => candidate.time));
    const simultaneousCandidates = candidates.filter(
      (candidate) => Math.abs(candidate.time - earliestTime) <= COLLISION_EPSILON,
    );
    const normalX = this.combineNormals(simultaneousCandidates.map((candidate) => candidate.normalX));
    const normalY = this.combineNormals(simultaneousCandidates.map((candidate) => candidate.normalY));
    const blockIds = simultaneousCandidates.flatMap((candidate) =>
      candidate.blockId === undefined ? [] : [candidate.blockId],
    );

    return {
      time: earliestTime,
      normalX,
      normalY,
      blockIds,
      hitsPaddle: simultaneousCandidates.some((candidate) => candidate.type === "paddle"),
      losesBall: simultaneousCandidates.some((candidate) => candidate.type === "lost"),
    };
  }

  private getWallCandidates(ball: Ball, maximumTime: number): CollisionCandidate[] {
    const candidates: CollisionCandidate[] = [];
    const { position, velocity, radius } = ball;

    if (velocity.x < 0) {
      this.addCandidateWithinTime(candidates, {
        time: (radius - position.x) / velocity.x,
        normalX: 1,
        normalY: 0,
        type: "surface",
      }, maximumTime);
    }

    if (velocity.x > 0) {
      this.addCandidateWithinTime(candidates, {
        time: (BOARD_WIDTH - radius - position.x) / velocity.x,
        normalX: -1,
        normalY: 0,
        type: "surface",
      }, maximumTime);
    }

    if (velocity.y < 0) {
      this.addCandidateWithinTime(candidates, {
        time: (radius - position.y) / velocity.y,
        normalX: 0,
        normalY: 1,
        type: "surface",
      }, maximumTime);
    }

    return candidates;
  }

  private getPaddleCandidates(
    ball: Ball,
    paddle: Paddle,
    maximumTime: number,
  ): CollisionCandidate[] {
    if (ball.velocity.y <= 0 || ball.position.y + ball.radius > paddle.y + COLLISION_EPSILON) {
      return [];
    }

    const collisionTime = (paddle.y - ball.radius - ball.position.y) / ball.velocity.y;
    if (collisionTime < -COLLISION_EPSILON || collisionTime > maximumTime + COLLISION_EPSILON) {
      return [];
    }

    const collisionX = ball.position.x + ball.velocity.x * collisionTime;
    const leftEdge = paddle.x - ball.radius;
    const rightEdge = paddle.x + paddle.width + ball.radius;

    if (collisionX < leftEdge || collisionX > rightEdge) {
      return [];
    }

    return [
      {
        time: Math.max(0, collisionTime),
        normalX: 0,
        normalY: -1,
        type: "paddle",
      },
    ];
  }

  private getBlockCandidates(
    ball: Ball,
    blocks: readonly Block[],
    destroyedBlockIds: ReadonlySet<string>,
    maximumTime: number,
  ): CollisionCandidate[] {
    const candidates: CollisionCandidate[] = [];

    for (const block of blocks) {
      if (!block.isAlive || destroyedBlockIds.has(block.id)) {
        continue;
      }

      const candidate = this.sweepBallAgainstBlock(ball, block, maximumTime);
      if (candidate !== null) {
        candidates.push(candidate);
      }
    }

    return candidates;
  }

  private getLossCandidates(ball: Ball, maximumTime: number): CollisionCandidate[] {
    if (ball.velocity.y <= 0) {
      return [];
    }

    const collisionTime = (BOARD_HEIGHT + ball.radius - ball.position.y) / ball.velocity.y;
    if (collisionTime < -COLLISION_EPSILON || collisionTime > maximumTime + COLLISION_EPSILON) {
      return [];
    }

    return [
      {
        time: Math.max(0, collisionTime),
        normalX: 0,
        normalY: 0,
        type: "lost",
      },
    ];
  }

  private sweepBallAgainstBlock(
    ball: Ball,
    block: Block,
    maximumTime: number,
  ): CollisionCandidate | null {
    const minimumX = block.x - ball.radius;
    const maximumX = block.x + block.width + ball.radius;
    const minimumY = block.y - ball.radius;
    const maximumY = block.y + block.height + ball.radius;
    const xTimes = this.getAxisTimes(ball.position.x, ball.velocity.x, minimumX, maximumX);
    const yTimes = this.getAxisTimes(ball.position.y, ball.velocity.y, minimumY, maximumY);

    if (xTimes === null || yTimes === null) {
      return null;
    }

    const entryTime = Math.max(xTimes.entry, yTimes.entry);
    const exitTime = Math.min(xTimes.exit, yTimes.exit);
    if (
      entryTime > exitTime ||
      exitTime < -COLLISION_EPSILON ||
      entryTime < -COLLISION_EPSILON ||
      entryTime > maximumTime + COLLISION_EPSILON
    ) {
      return null;
    }

    let normalX: -1 | 0 | 1 = 0;
    let normalY: -1 | 0 | 1 = 0;
    if (Math.abs(xTimes.entry - yTimes.entry) <= COLLISION_EPSILON) {
      normalX = ball.velocity.x > 0 ? -1 : 1;
      normalY = ball.velocity.y > 0 ? -1 : 1;
    } else if (xTimes.entry > yTimes.entry) {
      normalX = ball.velocity.x > 0 ? -1 : 1;
    } else {
      normalY = ball.velocity.y > 0 ? -1 : 1;
    }

    return {
      time: Math.max(0, entryTime),
      normalX,
      normalY,
      blockId: block.id,
      type: "surface",
    };
  }

  private getAxisTimes(
    position: number,
    velocity: number,
    minimum: number,
    maximum: number,
  ): AxisTimes | null {
    if (Math.abs(velocity) <= COLLISION_EPSILON) {
      if (position < minimum || position > maximum) {
        return null;
      }
      return { entry: Number.NEGATIVE_INFINITY, exit: Number.POSITIVE_INFINITY };
    }

    const firstTime = (minimum - position) / velocity;
    const secondTime = (maximum - position) / velocity;
    return {
      entry: Math.min(firstTime, secondTime),
      exit: Math.max(firstTime, secondTime),
    };
  }

  private getPaddleBounceVelocity(ball: Ball, paddle: Paddle): Vector2 {
    const paddleCenter = paddle.x + paddle.width / 2;
    const hitPosition = this.clamp((ball.position.x - paddleCenter) / (paddle.width / 2), -1, 1);
    const paddleMovement = this.clamp(paddle.velocityX / KEYBOARD_PADDLE_SPEED, -1, 1);
    const positionAngle = hitPosition * MAX_PADDLE_BOUNCE_ANGLE_DEGREES;
    const movementAngle = paddleMovement * MAX_PADDLE_MOVEMENT_ANGLE_DEGREES;
    const bounceAngle = this.clamp(
      positionAngle + movementAngle,
      -MAX_PADDLE_BOUNCE_ANGLE_DEGREES,
      MAX_PADDLE_BOUNCE_ANGLE_DEGREES,
    );
    const angleRadians = (bounceAngle * Math.PI) / 180;
    const speed = Math.hypot(ball.velocity.x, ball.velocity.y);

    return {
      x: Math.sin(angleRadians) * speed,
      y: -Math.cos(angleRadians) * speed,
    };
  }

  private addCandidateWithinTime(
    candidates: CollisionCandidate[],
    candidate: CollisionCandidate,
    maximumTime: number,
  ): void {
    if (
      candidate.time >= -COLLISION_EPSILON &&
      candidate.time <= maximumTime + COLLISION_EPSILON
    ) {
      candidates.push({ ...candidate, time: Math.max(0, candidate.time) });
    }
  }

  private combineNormals(normals: ReadonlyArray<-1 | 0 | 1>): -1 | 0 | 1 {
    const nonZeroNormals = normals.filter((normal) => normal !== 0);
    if (nonZeroNormals.length === 0) {
      return 0;
    }

    const sum = nonZeroNormals.reduce<number>((total, normal) => total + normal, 0);
    if (sum === 0) {
      return nonZeroNormals[0] ?? 0;
    }
    return sum > 0 ? 1 : -1;
  }

  private moveBall(ball: Ball, deltaSeconds: number): void {
    ball.position.x += ball.velocity.x * deltaSeconds;
    ball.position.y += ball.velocity.y * deltaSeconds;
  }

  private clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(Math.max(value, minimum), maximum);
  }
}
