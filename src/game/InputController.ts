import { BOARD_WIDTH } from "./config";
import type { InputSnapshot } from "./types";

const LEFT_KEYS = new Set(["ArrowLeft", "KeyA"]);
const RIGHT_KEYS = new Set(["ArrowRight", "KeyD"]);

export class InputController {
  private readonly pressedKeys = new Set<string>();
  private pointerTargetX: number | null = null;
  private enabled = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    document.addEventListener("keydown", this.handleKeyDown);
    document.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
    canvas.addEventListener("pointerdown", this.handlePointerInput);
    canvas.addEventListener("pointermove", this.handlePointerInput);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pressedKeys.clear();
      this.pointerTargetX = null;
    }
  }

  getSnapshot(): InputSnapshot {
    const movesLeft = [...LEFT_KEYS].some((key) => this.pressedKeys.has(key));
    const movesRight = [...RIGHT_KEYS].some((key) => this.pressedKeys.has(key));
    let keyboardDirection: -1 | 0 | 1 = 0;

    if (movesLeft !== movesRight) {
      keyboardDirection = movesLeft ? -1 : 1;
    }

    return {
      keyboardDirection,
      pointerTargetX: this.pointerTargetX,
    };
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled || (!LEFT_KEYS.has(event.code) && !RIGHT_KEYS.has(event.code))) {
      return;
    }

    event.preventDefault();
    this.pointerTargetX = null;
    this.pressedKeys.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (!LEFT_KEYS.has(event.code) && !RIGHT_KEYS.has(event.code)) {
      return;
    }

    this.pressedKeys.delete(event.code);
  };

  private readonly handleWindowBlur = (): void => {
    this.pressedKeys.clear();
  };

  private readonly handlePointerInput = (event: PointerEvent): void => {
    if (!this.enabled) {
      return;
    }

    if (event.type === "pointerdown") {
      this.canvas.setPointerCapture(event.pointerId);
      this.canvas.focus({ preventScroll: true });
    }

    const bounds = this.canvas.getBoundingClientRect();
    const relativeX = (event.clientX - bounds.left) / bounds.width;
    this.pointerTargetX = Math.min(Math.max(relativeX * BOARD_WIDTH, 0), BOARD_WIDTH);
  };
}
