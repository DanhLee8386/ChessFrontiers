import { AiDifficulty, chooseBestMove, GameState, Move } from '@skillchess/engine';

export interface AiWorkerRequest {
  state: GameState;
  difficulty: AiDifficulty;
}

export interface AiWorkerResponse {
  move: Move | null;
  elapsedMs: number;
}

self.onmessage = (event: MessageEvent<AiWorkerRequest>) => {
  const { state, difficulty } = event.data;
  const start = performance.now();
  const move = chooseBestMove(state, { difficulty });
  const elapsedMs = Math.round(performance.now() - start);
  const response: AiWorkerResponse = { move, elapsedMs };
  self.postMessage(response);
};
