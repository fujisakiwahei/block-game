import { describe, expect, it } from "vitest";
import { PhysicsEngine } from "../../src/game/PhysicsEngine";
import type { Ball, Block, Paddle } from "../../src/game/types";

const paddle: Paddle = {
  x: 500,
  y: 620,
  width: 200,
  height: 16,
  velocityX: 0,
};

function createBlock(id: string, x: number, y: number, width = 40): Block {
  return {
    id,
    x,
    y,
    width,
    height: 20,
    row: 0,
    column: 0,
    color: "#ffffff",
    isAlive: true,
    spawnedAt: 0,
  };
}

describe("PhysicsEngine", () => {
  it("detects a block crossed by a fast ball within one step", () => {
    const engine = new PhysicsEngine();
    const ball: Ball = {
      position: { x: 120, y: 50 },
      velocity: { x: 0, y: 1_000 },
      radius: 5,
    };

    const result = engine.update(ball, paddle, [createBlock("target", 100, 100)], 0.1);

    expect(result.events).toContainEqual({ type: "blocksDestroyed", blockIds: ["target"] });
    expect(result.ball.velocity.y).toBeLessThan(0);
  });

  it("destroys all blocks reached at the same contact time", () => {
    const engine = new PhysicsEngine();
    const ball: Ball = {
      position: { x: 140, y: 50 },
      velocity: { x: 0, y: 1_000 },
      radius: 5,
    };
    const blocks = [createBlock("left", 100, 100), createBlock("right", 140, 100)];

    const result = engine.update(ball, paddle, blocks, 0.1);

    expect(result.events).toContainEqual({
      type: "blocksDestroyed",
      blockIds: ["left", "right"],
    });
  });

  it("uses the paddle hit position to send the ball outward", () => {
    const engine = new PhysicsEngine();
    const ball: Ball = {
      position: { x: 685, y: 580 },
      velocity: { x: 0, y: 1_000 },
      radius: 10,
    };

    const result = engine.update(ball, paddle, [], 0.05);

    expect(result.events).toContainEqual({ type: "paddleHit" });
    expect(result.ball.velocity.x).toBeGreaterThan(0);
    expect(result.ball.velocity.y).toBeLessThan(0);
    expect(Math.hypot(result.ball.velocity.x, result.ball.velocity.y)).toBeCloseTo(1_000);
  });

  it("reflects from the side wall without changing speed", () => {
    const engine = new PhysicsEngine();
    const ball: Ball = {
      position: { x: 15, y: 400 },
      velocity: { x: -600, y: -200 },
      radius: 10,
    };

    const result = engine.update(ball, paddle, [], 0.02);

    expect(result.ball.velocity.x).toBeGreaterThan(0);
    expect(result.ball.velocity.y).toBe(-200);
    expect(Math.hypot(result.ball.velocity.x, result.ball.velocity.y)).toBeCloseTo(
      Math.hypot(ball.velocity.x, ball.velocity.y),
    );
  });
});
