import "./styles.css";
import { GameApp } from "./game/GameApp";

const canvas = document.getElementById("game-canvas");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Game canvas was not found.");
}

const dynamicCanvas = document.getElementById("dynamic-canvas");
if (!(dynamicCanvas instanceof HTMLCanvasElement)) {
  throw new Error("Dynamic canvas was not found.");
}

const gameApp = new GameApp(canvas, dynamicCanvas);
gameApp.start();
