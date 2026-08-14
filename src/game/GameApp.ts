import {
  FIXED_STEP_SECONDS,
  MAX_PADDLE_FRAME_SECONDS,
  MAX_STEPS_PER_FRAME,
} from "./config";
import { GameController } from "./GameController";
import { InputController } from "./InputController";
import { PhysicsEngine } from "./PhysicsEngine";
import { HighScoreStorage } from "../storage/HighScoreStorage";
import { CanvasRenderer } from "../ui/CanvasRenderer";
import { GameUi } from "../ui/GameUi";

export class GameApp {
  private readonly controller: GameController;
  private readonly inputController: InputController;
  private readonly renderer: CanvasRenderer;
  private readonly gameUi = new GameUi();
  private previousFrameTime: number | null = null;
  private accumulatedSeconds = 0;
  private inputIsEnabled = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    dynamicCanvas: HTMLCanvasElement,
  ) {
    const highScoreStorage = new HighScoreStorage();
    this.controller = new GameController(new PhysicsEngine(), highScoreStorage);
    this.inputController = new InputController(canvas);
    this.renderer = new CanvasRenderer(canvas, dynamicCanvas);

    this.gameUi.bind({
      onStart: (settings) => {
        this.controller.start(settings, performance.now());
        this.gameUi.focusCanvas(this.canvas);
      },
      onRetry: () => {
        this.controller.retry(performance.now());
        this.gameUi.focusCanvas(this.canvas);
      },
      onReturnToMenu: () => {
        this.controller.returnToMenu();
        this.updateMenuHighScore();
      },
      onSettingsChanged: () => this.updateMenuHighScore(),
    });

    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    this.updateMenuHighScore();
  }

  start(): void {
    window.requestAnimationFrame(this.handleAnimationFrame);
  }

  private readonly handleAnimationFrame = (now: number): void => {
    if (document.hidden) {
      this.previousFrameTime = null;
      this.accumulatedSeconds = 0;
      window.requestAnimationFrame(this.handleAnimationFrame);
      return;
    }

    const elapsedSeconds = this.getElapsedSeconds(now);
    this.controller.updatePaddleInput(
      Math.min(elapsedSeconds, MAX_PADDLE_FRAME_SECONDS),
      this.inputController.getSnapshot(),
    );
    this.accumulatedSeconds += elapsedSeconds;

    let completedSteps = 0;
    while (
      this.accumulatedSeconds >= FIXED_STEP_SECONDS &&
      completedSteps < MAX_STEPS_PER_FRAME
    ) {
      this.controller.update(FIXED_STEP_SECONDS, now);
      this.accumulatedSeconds -= FIXED_STEP_SECONDS;
      completedSteps += 1;
    }

    if (completedSteps === MAX_STEPS_PER_FRAME && this.accumulatedSeconds >= FIXED_STEP_SECONDS) {
      this.accumulatedSeconds = 0;
    }

    this.render(now);
    window.requestAnimationFrame(this.handleAnimationFrame);
  };

  private render(now: number): void {
    const effects = this.controller.consumeVisualEffects();
    this.renderer.handleEffects(effects);
    for (const effect of effects) {
      if (effect.type === "comboIncreased") {
        this.gameUi.notifyCombo();
      }
      if (effect.type === "miss") {
        this.gameUi.notifyMiss();
      }
    }

    const state = this.controller.state;
    const session = this.controller.session;
    const shouldEnableInput = state.type === "countdown" || state.type === "playing";
    if (shouldEnableInput !== this.inputIsEnabled) {
      this.inputIsEnabled = shouldEnableInput;
      this.inputController.setEnabled(shouldEnableInput);
    }

    const settings = session?.settings ?? this.gameUi.getSelectedSettings();
    const highScore = this.controller.getHighScore(settings);
    this.renderer.render(session, state, now);
    this.gameUi.render(
      state,
      session,
      highScore,
      this.controller.getRemainingMilliseconds(now),
      now,
    );
  }

  private updateMenuHighScore(): void {
    const settings = this.gameUi.getSelectedSettings();
    this.gameUi.updateMenuHighScore(this.controller.getHighScore(settings));
  }

  private getElapsedSeconds(now: number): number {
    if (this.previousFrameTime === null) {
      this.previousFrameTime = now;
      return 0;
    }

    const elapsedSeconds = Math.max(0, (now - this.previousFrameTime) / 1_000);
    this.previousFrameTime = now;
    return elapsedSeconds;
  }

  private readonly handleVisibilityChange = (): void => {
    this.previousFrameTime = null;
    this.accumulatedSeconds = 0;
  };
}
