import {
  allSkills,
  applyMoveUnsafe,
  chooseBestMove,
  createGame,
  getStatus,
  Loadout,
  PieceType,
  RULESET_VERSION,
  skillsFor,
} from '@skillchess/engine';

interface SkillRecord {
  games: number;
  wins: number;
  draws: number;
  losses: number;
}

const PIECE_TYPES: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

function parseArg(flag: string, fallback: number): number {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    const val = Number.parseInt(process.argv[idx + 1], 10);
    if (!Number.isNaN(val) && val > 0) return val;
  }
  return fallback;
}

function randomLoadout(): Loadout {
  const out = {} as Loadout;
  for (const pt of PIECE_TYPES) {
    const opts = skillsFor(pt);
    out[pt] = opts[Math.floor(Math.random() * opts.length)].id;
  }
  return out;
}

function runSimulation() {
  const numGames = parseArg('--games', 20);
  const depth = parseArg('--depth', 1);
  const maxPlies = parseArg('--max-plies', 120);

  const stats = new Map<string, SkillRecord>();
  for (const s of allSkills()) {
    stats.set(s.id, { games: 0, wins: 0, draws: 0, losses: 0 });
  }

  let whiteWins = 0;
  let blackWins = 0;
  let draws = 0;
  const startedAt = Date.now();

  for (let g = 0; g < numGames; g++) {
    const lw = randomLoadout();
    const lb = randomLoadout();
    let state = createGame(lw, lb);
    let outcome: 'w' | 'b' | 'draw' = 'draw';

    for (let ply = 0; ply < maxPlies; ply++) {
      const move = chooseBestMove(state, { depth });
      if (!move) break;
      state = applyMoveUnsafe(state, move, true);
      const status = getStatus(state);
      if (status.state === 'checkmate') {
        outcome = status.winner;
        break;
      }
      if (status.state === 'draw') {
        outcome = 'draw';
        break;
      }
    }

    if (outcome === 'w') whiteWins++;
    else if (outcome === 'b') blackWins++;
    else draws++;

    for (const pt of PIECE_TYPES) {
      const wRec = stats.get(lw[pt])!;
      const bRec = stats.get(lb[pt])!;
      wRec.games++;
      bRec.games++;
      if (outcome === 'w') {
        wRec.wins++;
        bRec.losses++;
      } else if (outcome === 'b') {
        wRec.losses++;
        bRec.wins++;
      } else {
        wRec.draws++;
        bRec.draws++;
      }
    }
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(`\n=== Chess Frontiers Balance Simulator (v${RULESET_VERSION}) ===`);
  console.log(
    `Games: ${numGames} | Depth: ${depth} | W: ${whiteWins} | B: ${blackWins} | Draw: ${draws} | Time: ${elapsedSec}s\n`,
  );

  const rows = [...stats.entries()]
    .map(([skillId, r]) => {
      const score = r.games > 0 ? ((r.wins + r.draws * 0.5) / r.games) * 100 : 0;
      const flag =
        r.games >= 5 && score > 55 ? 'STRONG (>55%)' : r.games >= 5 && score < 45 ? 'WEAK (<45%)' : 'OK';
      return {
        skillId,
        games: r.games,
        wins: r.wins,
        draws: r.draws,
        losses: r.losses,
        scorePct: `${score.toFixed(1)}%`,
        status: flag,
      };
    })
    .sort((a, b) => Number.parseFloat(b.scorePct) - Number.parseFloat(a.scorePct));

  console.table(rows);
}

runSimulation();
