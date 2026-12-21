export interface EloResult {
  newRatingW: number;
  newRatingB: number;
  deltaW: number;
  deltaB: number;
}

/**
 * Standard simple Elo rating update (K = 32 by default).
 * scoreW: 1 for White win, 0.5 for draw, 0 for Black win.
 */
export function calculateElo(
  ratingW: number,
  ratingB: number,
  scoreW: 0 | 0.5 | 1,
  kFactor = 32,
): EloResult {
  const expectedW = 1 / (1 + Math.pow(10, (ratingB - ratingW) / 400));
  const expectedB = 1 - expectedW;
  const scoreB = 1 - scoreW;

  const deltaW = Math.round(kFactor * (scoreW - expectedW));
  const deltaB = Math.round(kFactor * (scoreB - expectedB));

  return {
    newRatingW: Math.max(100, ratingW + deltaW),
    newRatingB: Math.max(100, ratingB + deltaB),
    deltaW,
    deltaB,
  };
}
