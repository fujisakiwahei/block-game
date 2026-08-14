import type { Difficulty, GameMode, GameSettings } from "../game/types";

const STORAGE_KEY = "violet-break.high-scores.v1";
const MODES: readonly GameMode[] = ["scoreAttack", "endless"];
const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "hard"];

type StoredScores = Record<string, number>;

export class HighScoreStorage {
  private readonly scores: StoredScores;

  constructor(private readonly getStorage: () => Storage = () => window.localStorage) {
    this.scores = this.loadScores();
  }

  get(settings: GameSettings): number {
    return this.scores[this.getScoreKey(settings)] ?? 0;
  }

  saveIfHigher(settings: GameSettings, score: number): boolean {
    const normalizedScore = Math.max(0, Math.floor(score));
    const key = this.getScoreKey(settings);
    const previousScore = this.scores[key] ?? 0;

    if (normalizedScore <= previousScore) {
      return false;
    }

    this.scores[key] = normalizedScore;
    this.persistScores();
    return true;
  }

  private loadScores(): StoredScores {
    try {
      const storedValue = this.getStorage().getItem(STORAGE_KEY);
      if (storedValue === null) {
        return {};
      }

      const parsedValue: unknown = JSON.parse(storedValue);
      if (!this.isRecord(parsedValue)) {
        return {};
      }

      const validScores: StoredScores = {};
      for (const mode of MODES) {
        for (const difficulty of DIFFICULTIES) {
          const key = this.getScoreKey({ mode, difficulty });
          const score = parsedValue[key];
          if (typeof score === "number" && Number.isFinite(score) && score >= 0) {
            validScores[key] = Math.floor(score);
          }
        }
      }
      return validScores;
    } catch {
      return {};
    }
  }

  private persistScores(): void {
    try {
      this.getStorage().setItem(STORAGE_KEY, JSON.stringify(this.scores));
    } catch {
      // 保存機能が利用できなくても、現在のゲームセッションは継続させる。
    }
  }

  private getScoreKey(settings: GameSettings): string {
    return `${settings.mode}:${settings.difficulty}`;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
