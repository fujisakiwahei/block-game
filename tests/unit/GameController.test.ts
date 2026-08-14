import { describe, expect, it } from "vitest";
import { FIXED_STEP_SECONDS, SCORE_ATTACK_MILLISECONDS } from "../../src/game/config";
import { GameController } from "../../src/game/GameController";
import { PhysicsEngine } from "../../src/game/PhysicsEngine";
import { HighScoreStorage } from "../../src/storage/HighScoreStorage";

describe("GameController", () => {
  it("starts the score attack clock when the first countdown ends", () => {
    const unavailableStorage = (): Storage => {
      throw new Error("Storage is unavailable");
    };
    const controller = new GameController(
      new PhysicsEngine(),
      new HighScoreStorage(unavailableStorage),
    );

    controller.start({ mode: "scoreAttack", difficulty: "normal" }, 0);
    controller.update(FIXED_STEP_SECONDS, 2_999);
    expect(controller.state.type).toBe("countdown");
    expect(controller.getRemainingMilliseconds(2_999)).toBe(SCORE_ATTACK_MILLISECONDS);

    controller.update(FIXED_STEP_SECONDS, 3_000);
    expect(controller.state.type).toBe("playing");
    expect(controller.getRemainingMilliseconds(3_000)).toBe(SCORE_ATTACK_MILLISECONDS);
    expect(controller.session?.ball.velocity.x).toBeGreaterThan(0);
    expect(controller.session?.ball.velocity.y).toBeLessThan(0);
  });

  it("updates keyboard movement independently from the physics tick", () => {
    const unavailableStorage = (): Storage => {
      throw new Error("Storage is unavailable");
    };
    const controller = new GameController(
      new PhysicsEngine(),
      new HighScoreStorage(unavailableStorage),
    );
    const rightInput = { keyboardDirection: 1, pointerTargetX: null } as const;

    controller.start({ mode: "endless", difficulty: "normal" }, 0);
    const initialX = controller.session?.paddle.x ?? 0;
    controller.updatePaddleInput(1 / 60, rightInput);
    const movedX = controller.session?.paddle.x ?? 0;
    expect(movedX).toBeGreaterThan(initialX);

    controller.update(FIXED_STEP_SECONDS, 100);
    expect(controller.session?.paddle.x).toBe(movedX);
  });
});
