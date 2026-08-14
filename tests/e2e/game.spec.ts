import { expect, test } from "@playwright/test";

test.describe("Violet Break", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("shows the game settings and records a desktop screenshot", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Violet Break" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "ゲーム設定" })).toBeVisible();
    await expect(page.getByText("この設定のハイスコア: 0")).toBeVisible();

    await page.screenshot({ path: "tests/screenshots/menu-desktop.png", fullPage: true });
  });

  test("starts a score attack after the countdown", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "ゲームスタート" }).click();

    await expect(page.getByText("READY")).toBeVisible();
    await expect(page.locator("#lives-value")).toHaveText("●●●");
    await page.screenshot({ path: "tests/screenshots/countdown-desktop.png", fullPage: true });

    await expect(page.getByText("READY")).toBeHidden({ timeout: 4_000 });
    await expect(page.locator("#time-value")).not.toHaveText("2:00", { timeout: 2_000 });
    await page.screenshot({ path: "tests/screenshots/playing-desktop.png", fullPage: true });
  });

  test("draws keyboard movement on the first animation frame", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "ゲームスタート" }).click();

    await page.waitForFunction(() => {
      const canvas = document.querySelector("#dynamic-canvas");
      if (!(canvas instanceof HTMLCanvasElement)) {
        return false;
      }

      const context = canvas.getContext("2d");
      return context !== null && context.getImageData(0, 0, canvas.width, canvas.height).data.some(
        (channel) => channel > 0,
      );
    });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
        }),
    );

    await page.evaluate(() => {
      const dynamicCanvas = document.querySelector("#dynamic-canvas");
      const staticCanvas = document.querySelector("#game-canvas");
      if (
        !(dynamicCanvas instanceof HTMLCanvasElement) ||
        !(staticCanvas instanceof HTMLCanvasElement)
      ) {
        throw new Error("Canvas layers were not found");
      }

      const getPaddleCenter = (): number => {
        const context = dynamicCanvas.getContext("2d");
        if (context === null) {
          throw new Error("Canvas context was not found");
        }
        const pixelRatio = dynamicCanvas.width / 1_200;
        const pixels = context.getImageData(
          0,
          Math.floor(619 * pixelRatio),
          dynamicCanvas.width,
          Math.ceil(18 * pixelRatio),
        ).data;
        let xTotal = 0;
        let pixelCount = 0;

        for (let index = 0; index < pixels.length; index += 4) {
          const red = pixels[index] ?? 0;
          const blue = pixels[index + 2] ?? 0;
          const alpha = pixels[index + 3] ?? 0;
          if (red > 140 && blue > 160 && alpha > 200) {
            xTotal += (index / 4) % dynamicCanvas.width;
            pixelCount += 1;
          }
        }
        return xTotal / pixelCount;
      };

      const initialCenter = getPaddleCenter();
      const resultWindow = window as Window & {
        __paddleMovementOnFirstFrame?: number;
        __staticLayerDrawCalls?: number;
      };
      resultWindow.__paddleMovementOnFirstFrame = 0;
      const staticContext = staticCanvas.getContext("2d");
      if (staticContext === null) {
        throw new Error("Static canvas context was not found");
      }
      resultWindow.__staticLayerDrawCalls = 0;
      const originalFillRect = staticContext.fillRect.bind(staticContext);
      staticContext.fillRect = (...arguments_) => {
        resultWindow.__staticLayerDrawCalls = (resultWindow.__staticLayerDrawCalls ?? 0) + 1;
        originalFillRect(...arguments_);
      };
      window.addEventListener(
        "keydown",
        () => {
          window.requestAnimationFrame(() => {
            resultWindow.__paddleMovementOnFirstFrame = Math.abs(
              getPaddleCenter() - initialCenter,
            );
          });
        },
        { once: true },
      );
    });

    await page.keyboard.down("ArrowRight");
    await page.waitForFunction(
      () =>
        ((window as Window & { __paddleMovementOnFirstFrame?: number })
          .__paddleMovementOnFirstFrame ?? 0) > 0,
    );
    const movementOnFirstFrame = await page.evaluate(
      () =>
        (window as Window & { __paddleMovementOnFirstFrame?: number })
          .__paddleMovementOnFirstFrame,
    );
    await page.keyboard.up("ArrowRight");

    expect(movementOnFirstFrame).toBeGreaterThan(1);

    const staticLayerResult = await page.evaluate(() => ({
      drawCalls: (window as Window & { __staticLayerDrawCalls?: number })
        .__staticLayerDrawCalls,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    }));
    expect(staticLayerResult).toEqual({ drawCalls: 0, reducedMotion: true });
  });

  test("supports a portrait viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByText("横向きにすると、より快適にプレイできます。")).toBeVisible();
    const startButton = page.getByRole("button", { name: "ゲームスタート" });
    await expect(startButton).toBeVisible();

    const gameFrameBounds = await page.locator(".game-frame").boundingBox();
    const startButtonBounds = await startButton.boundingBox();
    expect(gameFrameBounds).not.toBeNull();
    expect(startButtonBounds).not.toBeNull();
    if (gameFrameBounds !== null && startButtonBounds !== null) {
      expect(startButtonBounds.y + startButtonBounds.height).toBeLessThanOrEqual(
        gameFrameBounds.y + gameFrameBounds.height,
      );
    }

    await page.screenshot({ path: "tests/screenshots/menu-mobile.png", fullPage: true });
  });
});
