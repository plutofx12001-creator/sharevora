import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Grid,
  Play,
  RotateCcw,
  Share2,
  Trophy,
} from 'lucide-react';

type Direction = 'up' | 'down' | 'left' | 'right';

function createEmptyGrid(): number[] {
  return Array(16).fill(0);
}

function spawnTile(grid: number[]): number[] {
  const emptyIndices = grid
    .map((v, i) => (v === 0 ? i : -1))
    .filter((i) => i !== -1);
  if (emptyIndices.length === 0) return grid;
  const pick = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  const next = [...grid];
  next[pick] = Math.random() < 0.85 ? 2 : 4;
  return next;
}

function slideLine(line: number[]): { result: number[]; gained: number } {
  const nonZero = line.filter((n) => n !== 0);
  const merged: number[] = [];
  let gained = 0;
  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const doubled = nonZero[i] * 2;
      merged.push(doubled);
      gained += doubled;
      i += 2;
    } else {
      merged.push(nonZero[i]);
      i += 1;
    }
  }
  while (merged.length < 4) merged.push(0);
  return { result: merged, gained };
}

function applyMove(
  grid: number[],
  dir: Direction
): { nextGrid: number[]; moved: boolean; gained: number } {
  const next = [...grid];
  let gained = 0;
  let moved = false;

  for (let i = 0; i < 4; i += 1) {
    const indices: number[] = [];
    for (let j = 0; j < 4; j += 1) {
      if (dir === 'left') indices.push(i * 4 + j);
      if (dir === 'right') indices.push(i * 4 + (3 - j));
      if (dir === 'up') indices.push(j * 4 + i);
      if (dir === 'down') indices.push((3 - j) * 4 + i);
    }
    const line = indices.map((idx) => grid[idx]);
    const { result, gained: lineGain } = slideLine(line);
    gained += lineGain;
    indices.forEach((idx, pos) => {
      if (next[idx] !== result[pos]) moved = true;
      next[idx] = result[pos];
    });
  }

  return { nextGrid: next, moved, gained };
}

function hasMovesLeft(grid: number[]): boolean {
  if (grid.includes(0)) return true;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const val = grid[r * 4 + c];
      if (r < 3 && grid[(r + 1) * 4 + c] === val) return true;
      if (c < 3 && grid[r * 4 + (c + 1)] === val) return true;
    }
  }
  return false;
}

function tileTone(val: number): string {
  switch (val) {
    case 0:
      return 'koraa-inset text-transparent';
    case 2:
      return 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100';
    case 4:
      return 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200';
    case 8:
      return 'bg-emerald-500 text-white';
    case 16:
      return 'bg-emerald-600 text-white';
    case 32:
      return 'bg-teal-600 text-white';
    case 64:
      return 'bg-amber-500 text-white';
    case 128:
      return 'bg-amber-600 text-white';
    case 256:
      return 'bg-orange-600 text-white';
    default:
      return 'bg-rose-600 text-white';
  }
}

interface NumberPuzzleGameProps {
  saving: boolean;
  onSaveScore: (score: number) => Promise<void>;
  onShareResult: (summary: string) => Promise<void>;
}

export const NumberPuzzleGame: React.FC<NumberPuzzleGameProps> = ({
  saving,
  onSaveScore,
  onShareResult,
}) => {
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [grid, setGrid] = useState<number[]>(() => spawnTile(spawnTile(createEmptyGrid())));
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [scoreSaved, setScoreSaved] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const highestTile = grid.reduce((m, n) => Math.max(m, n), 0);

  const startGame = () => {
    const initial = spawnTile(spawnTile(createEmptyGrid()));
    setGrid(initial);
    setScore(0);
    setMoves(0);
    setScoreSaved(false);
    setPhase('playing');
  };

  const handleMove = (dir: Direction) => {
    if (phase !== 'playing') return;
    const { nextGrid, moved, gained } = applyMove(grid, dir);
    if (!moved) return;
    const withSpawn = spawnTile(nextGrid);
    setGrid(withSpawn);
    setScore((s) => s + gained + 5);
    setMoves((m) => m + 1);
    if (!hasMovesLeft(withSpawn)) {
      setPhase('done');
    }
  };

  if (phase === 'idle') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Grid className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>Number Merge 2048</span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Swipe or use the big thumb-friendly D-pad to merge matching tiles.
          </p>
        </div>

        <div className="koraa-inset rounded-2xl p-5 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
          <div className="font-semibold text-zinc-900 dark:text-zinc-100">How to play:</div>
          <ul className="space-y-1.5 list-disc pl-4">
            <li>Slide all tiles Up, Down, Left, or Right.</li>
            <li>Matching numbers combine into their sum (2 + 2 → 4 → 8 → 16 → 64 → ...).</li>
            <li>Tap "Finish &amp; Bank Score" anytime, or play until no moves remain!</li>
          </ul>
        </div>

        <button
          type="button"
          onClick={startGame}
          className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4" />
          <span>Start Number Merge</span>
        </button>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <div className="space-y-5">
        <div className="koraa-inset rounded-2xl p-5 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Number Merge Finished
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-1">
              {score.toLocaleString()} pts
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Highest Tile: {highestTile} · Moves: {moves} · +{Math.round(score / 10)} KP
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {score > 0 && !scoreSaved && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                await onSaveScore(score);
                setScoreSaved(true);
              }}
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              {saving ? 'Saving...' : 'Save Score to Leaderboard'}
            </button>
          )}
          {scoreSaved && (
            <div className="flex-1 min-h-[46px] px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Saved!</span>
            </div>
          )}
          <button
            type="button"
            onClick={() =>
              void onShareResult(
                `Reached tile ${highestTile} with ${score.toLocaleString()} pts in ${moves} moves on Koraa Number Merge 2048!`
              )
            }
            className="min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={startGame}
            className="min-h-[46px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 font-semibold">
            Best Tile: {highestTile}
          </span>
          <span className="text-zinc-500">Moves: {moves}</span>
        </div>
        <div className="font-bold text-base text-emerald-700 dark:text-emerald-400">
          {score.toLocaleString()} pts
        </div>
      </div>

      {/* 4x4 Swipe Grid */}
      <div
        onTouchStart={(e) => {
          const touch = e.touches[0];
          touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current) return;
          const touch = e.changedTouches[0];
          const dx = touch.clientX - touchStartRef.current.x;
          const dy = touch.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            handleMove(dx > 0 ? 'right' : 'left');
          } else {
            handleMove(dy > 0 ? 'down' : 'up');
          }
        }}
        className="grid grid-cols-4 gap-2 max-w-[320px] w-full mx-auto p-2.5 rounded-2xl bg-zinc-100 dark:bg-white/[0.04] touch-none select-none"
      >
        {grid.map((val, idx) => (
          <div
            key={idx}
            className={`aspect-square rounded-xl flex items-center justify-center font-display text-lg sm:text-xl font-bold font-mono-tabular transition-all ${tileTone(
              val
            )}`}
          >
            {val > 0 ? val : ''}
          </div>
        ))}
      </div>

      {/* Android-friendly D-pad & Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
        <div className="grid grid-cols-3 gap-1.5 w-[156px]">
          <div />
          <button
            type="button"
            aria-label="Slide Up"
            onClick={() => handleMove('up')}
            className="h-11 rounded-xl koraa-surface flex items-center justify-center active:scale-95"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Slide Left"
            onClick={() => handleMove('left')}
            className="h-11 rounded-xl koraa-surface flex items-center justify-center active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Slide Down"
            onClick={() => handleMove('down')}
            className="h-11 rounded-xl koraa-surface flex items-center justify-center active:scale-95"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Slide Right"
            onClick={() => handleMove('right')}
            className="h-11 rounded-xl koraa-surface flex items-center justify-center active:scale-95"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={startGame}
            className="min-h-[44px] px-3.5 rounded-xl koraa-inset text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={score === 0}
            onClick={() => setPhase('done')}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-xs font-semibold"
          >
            Finish &amp; Bank Score
          </button>
        </div>
      </div>
    </div>
  );
};
