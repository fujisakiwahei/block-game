import { DIFFICULTY_SETTINGS } from "../game/config";
import { getComboMultiplier } from "../game/scoring";
import type { GameSession, GameSettings, GameState } from "../game/types";

interface GameUiCallbacks {
  onStart: (settings: GameSettings) => void;
  onRetry: () => void;
  onReturnToMenu: () => void;
  onSettingsChanged: (settings: GameSettings) => void;
}

export class GameUi {
  private readonly hud = this.getElement<HTMLElement>("hud");
  private readonly menuScreen = this.getElement<HTMLElement>("menu-screen");
  private readonly countdownScreen = this.getElement<HTMLElement>("countdown-screen");
  private readonly gameOverScreen = this.getElement<HTMLElement>("game-over-screen");
  private readonly scoreValue = this.getElement<HTMLElement>("score-value");
  private readonly highScoreValue = this.getElement<HTMLElement>("high-score-value");
  private readonly livesValue = this.getElement<HTMLElement>("lives-value");
  private readonly stageValue = this.getElement<HTMLElement>("stage-value");
  private readonly difficultyValue = this.getElement<HTMLElement>("difficulty-value");
  private readonly timerMetric = this.getElement<HTMLElement>("timer-metric");
  private readonly timeValue = this.getElement<HTMLElement>("time-value");
  private readonly comboMetric = this.getElement<HTMLElement>("combo-metric");
  private readonly comboValue = this.getElement<HTMLElement>("combo-value");
  private readonly countdownLabel = this.getElement<HTMLElement>("countdown-label");
  private readonly countdownValue = this.getElement<HTMLElement>("countdown-value");
  private readonly resultKicker = this.getElement<HTMLElement>("result-kicker");
  private readonly gameOverTitle = this.getElement<HTMLElement>("game-over-title");
  private readonly resultReason = this.getElement<HTMLElement>("result-reason");
  private readonly resultScore = this.getElement<HTMLElement>("result-score-value");
  private readonly resultHighScore = this.getElement<HTMLElement>("result-high-score");
  private readonly resultStage = this.getElement<HTMLElement>("result-stage");
  private readonly menuHighScore = this.getElement<HTMLElement>("menu-high-score");
  private readonly missFlash = this.getElement<HTMLElement>("miss-flash");
  private readonly startButton = this.getElement<HTMLButtonElement>("start-button");
  private readonly retryButton = this.getElement<HTMLButtonElement>("retry-button");
  private readonly menuButton = this.getElement<HTMLButtonElement>("menu-button");
  private comboAnimationTimer: number | null = null;
  private missAnimationTimer: number | null = null;
  private previousStateType: GameState["type"] | null = null;

  bind(callbacks: GameUiCallbacks): void {
    this.startButton.addEventListener("click", () => callbacks.onStart(this.getSelectedSettings()));
    this.retryButton.addEventListener("click", callbacks.onRetry);
    this.menuButton.addEventListener("click", callbacks.onReturnToMenu);

    document.querySelectorAll<HTMLInputElement>('input[name="mode"], input[name="difficulty"]').forEach(
      (input) => {
        input.addEventListener("change", () => callbacks.onSettingsChanged(this.getSelectedSettings()));
      },
    );
  }

  render(
    state: GameState,
    session: GameSession | null,
    highScore: number,
    remainingMilliseconds: number | null,
    now: number,
  ): void {
    this.menuScreen.hidden = state.type !== "menu";
    this.hud.hidden = state.type === "menu";
    this.countdownScreen.hidden = state.type !== "countdown";
    this.gameOverScreen.hidden = state.type !== "gameOver";

    if (state.type !== this.previousStateType) {
      if (state.type === "gameOver") {
        this.retryButton.focus({ preventScroll: true });
      }
      if (state.type === "menu" && this.previousStateType !== null) {
        this.startButton.focus({ preventScroll: true });
      }
      this.previousStateType = state.type;
    }

    if (state.type === "menu" || session === null) {
      return;
    }

    this.setText(this.scoreValue, this.formatNumber(session.score));
    this.setText(this.highScoreValue, this.formatNumber(Math.max(highScore, session.score)));
    this.setText(this.livesValue, "●".repeat(Math.max(0, session.lives)));
    this.setText(this.stageValue, String(session.stage));
    this.setText(this.difficultyValue, DIFFICULTY_SETTINGS[session.settings.difficulty].label);
    this.setText(this.comboValue, `×${getComboMultiplier(session.comboCount)}`);

    this.timerMetric.hidden = session.settings.mode !== "scoreAttack";
    if (remainingMilliseconds !== null) {
      this.setText(this.timeValue, this.formatTime(remainingMilliseconds));
      this.timerMetric.classList.toggle("metric--urgent", remainingMilliseconds <= 10_000);
    }

    if (state.type === "countdown") {
      const seconds = Math.max(1, Math.ceil((state.endsAt - now) / 1_000));
      const label = this.getCountdownLabel(state.reason, session.stage);
      this.setText(this.countdownLabel, label);
      this.setText(this.countdownValue, String(seconds));
    }

    if (state.type === "gameOver") {
      this.setText(this.resultKicker, state.isNewHighScore ? "NEW HIGH SCORE" : "RUN COMPLETE");
      this.setText(this.gameOverTitle, state.isNewHighScore ? "記録更新！" : "ゲームオーバー");
      this.setText(
        this.resultReason,
        state.reason === "time" ? "2分間のチャレンジが終了しました" : "残機を使い切りました",
      );
      this.setText(this.resultScore, this.formatNumber(session.score));
      this.setText(this.resultHighScore, this.formatNumber(highScore));
      this.setText(this.resultStage, String(session.stage));
    }
  }

  updateMenuHighScore(score: number): void {
    this.setText(this.menuHighScore, `この設定のハイスコア: ${this.formatNumber(score)}`);
  }

  notifyCombo(): void {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    this.comboMetric.classList.remove("metric--combo-pop");
    window.requestAnimationFrame(() => this.comboMetric.classList.add("metric--combo-pop"));
    if (this.comboAnimationTimer !== null) {
      window.clearTimeout(this.comboAnimationTimer);
    }
    this.comboAnimationTimer = window.setTimeout(() => {
      this.comboMetric.classList.remove("metric--combo-pop");
    }, 220);
  }

  notifyMiss(): void {
    this.missFlash.classList.add("miss-flash--visible");
    if (this.missAnimationTimer !== null) {
      window.clearTimeout(this.missAnimationTimer);
    }
    this.missAnimationTimer = window.setTimeout(() => {
      this.missFlash.classList.remove("miss-flash--visible");
    }, 180);
  }

  focusCanvas(canvas: HTMLCanvasElement): void {
    canvas.focus({ preventScroll: true });
  }

  getSelectedSettings(): GameSettings {
    const modeInput = document.querySelector<HTMLInputElement>('input[name="mode"]:checked');
    const difficultyInput = document.querySelector<HTMLInputElement>(
      'input[name="difficulty"]:checked',
    );
    const mode = modeInput?.value;
    const difficulty = difficultyInput?.value;

    if ((mode !== "scoreAttack" && mode !== "endless") ||
      (difficulty !== "easy" && difficulty !== "normal" && difficulty !== "hard")) {
      throw new Error("Game settings are incomplete.");
    }

    return { mode, difficulty };
  }

  private getCountdownLabel(reason: "start" | "miss" | "stage", stage: number): string {
    if (reason === "miss") {
      return "TRY AGAIN";
    }
    if (reason === "stage") {
      return `STAGE ${stage}`;
    }
    return "READY";
  }

  private formatTime(milliseconds: number): string {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1_000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  private formatNumber(value: number): string {
    return Math.max(0, Math.floor(value)).toLocaleString("ja-JP");
  }

  private setText(element: HTMLElement, value: string): void {
    if (element.textContent !== value) {
      element.textContent = value;
    }
  }

  private getElement<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (element === null) {
      throw new Error(`Required element was not found: ${id}`);
    }
    return element as T;
  }
}
