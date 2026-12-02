import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lightbulb,
  Play,
  RotateCcw,
  Share2,
  Shuffle,
  SkipForward,
  Trophy,
  Type,
} from 'lucide-react';

interface WordPuzzleRound {
  word: string;
  clue: string;
  level: number;
}

const WORD_POOL: WordPuzzleRound[] = [
  { word: 'LAGOS', clue: 'Nigeria’s vibrant coastal megacity & tech capital', level: 1 },
  { word: 'PULSE', clue: 'Rhythmic beat or quick reaction challenge', level: 1 },
  { word: 'ARENA', clue: 'Stage where competitive players face off', level: 1 },
  { word: 'MUSIC', clue: 'Afrobeats, jazz, highlife, and melodies', level: 1 },
  { word: 'ABUJA', clue: 'Federal capital territory of Nigeria', level: 2 },
  { word: 'GLOBE', clue: 'Worldwide network connecting continents', level: 2 },
  { word: 'WALLET', clue: 'Digital space holding multi-currency balances', level: 2 },
  { word: 'STREAM', clue: 'Live video broadcast to an audience', level: 2 },
  { word: 'CREATOR', clue: 'Maker of videos, posts, and original art', level: 3 },
  { word: 'NAIRA', clue: 'Official Nigerian currency (NGN)', level: 3 },
  { word: 'SUMMIT', clue: 'Highest point or major founder gathering', level: 3 },
  { word: 'ACCRA', clue: 'Coastal capital city of Ghana', level: 4 },
  { word: 'NAIROBI', clue: 'East Africa’s Green City in the Sun', level: 4 },
  { word: 'VICTORY', clue: 'Winning result at the end of a duel', level: 5 },
  { word: 'NETWORK', clue: 'Connected community of people worldwide', level: 5 },
];

interface TileToken {
  id: number;
  char: string;
}

function scrambleWord(word: string): TileToken[] {
  const letters = word.split('').map((char, idx) => ({ id: idx, char }));
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const copy = [...letters].sort(() => Math.random() - 0.5);
    if (copy.map((c) => c.char).join('') !== word) return copy;
  }
  return letters.reverse();
}

interface WordPuzzleGameProps {
  saving: boolean;
  onSaveScore: (score: number) => Promise<void>;
  onShareResult: (summary: string) => Promise<void>;
}

const TOTAL_LEVELS = 5;

export const WordPuzzleGame: React.FC<WordPuzzleGameProps> = ({
  saving,
  onSaveScore,
  onShareResult,
}) => {
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [rounds, setRounds] = useState<WordPuzzleRound[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [poolTiles, setPoolTiles] = useState<TileToken[]>([]);
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(90);
  const [score, setScore] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [scoreSaved, setScoreSaved] = useState(false);

  const currentRound = rounds[roundIdx];

  const loadRound = (r: WordPuzzleRound) => {
    setPoolTiles(scrambleWord(r.word));
    setPickedIds([]);
    setHintUsed(false);
    setFeedback(null);
  };

  const startGame = () => {
    const selected: WordPuzzleRound[] = [];
    for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl += 1) {
      const candidates = WORD_POOL.filter((w) => w.level === lvl);
      const pick = candidates[Math.floor(Math.random() * candidates.length)] || WORD_POOL[lvl];
      selected.push(pick);
    }
    setRounds(selected);
    setRoundIdx(0);
    setTimeLeft(90);
    setScore(0);
    setSolvedCount(0);
    setScoreSaved(false);
    loadRound(selected[0]);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    if (timeLeft <= 0) {
      setPhase('done');
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, timeLeft]);

  const advanceRound = () => {
    if (roundIdx + 1 >= rounds.length) {
      setScore((s) => s + timeLeft * 4);
      setPhase('done');
      return;
    }
    const nextIdx = roundIdx + 1;
    setRoundIdx(nextIdx);
    loadRound(rounds[nextIdx]);
  };

  const handlePickTile = (tileId: number) => {
    if (!currentRound || phase !== 'playing') return;
    if (pickedIds.includes(tileId) || pickedIds.length >= currentRound.word.length) return;
    const nextPicked = [...pickedIds, tileId];
    setPickedIds(nextPicked);
    setFeedback(null);

    if (nextPicked.length === currentRound.word.length) {
      const attempt = nextPicked
        .map((id) => poolTiles.find((t) => t.id === id)?.char || '')
        .join('');
      if (attempt === currentRound.word) {
        const pts = 160 + currentRound.level * 45 - (hintUsed ? 30 : 0);
        setScore((s) => s + Math.max(80, pts));
        setSolvedCount((c) => c + 1);
        setFeedback(`Correct! "${currentRound.word}" (+${Math.max(80, pts)} pts)`);
        window.setTimeout(() => {
          advanceRound();
        }, 650);
      } else {
        setFeedback('Not quite — tap slots to rearrange or Clear.');
      }
    }
  };

  const handleRemoveSlot = (slotIdx: number) => {
    setPickedIds((prev) => prev.filter((_, idx) => idx !== slotIdx));
    setFeedback(null);
  };

  const handleHint = () => {
    if (!currentRound || hintUsed) return;
    const firstNeededChar = currentRound.word[0];
    const targetTile = poolTiles.find((t) => t.char === firstNeededChar);
    if (!targetTile) return;
    setHintUsed(true);
    setPickedIds([targetTile.id]);
    setFeedback(`Hint (-30 pts): First letter is "${firstNeededChar}".`);
  };

  if (phase === 'idle') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Type className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>Word Scramble Arena</span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            5 progressive word levels designed for effortless one-tap play on mobile.
          </p>
        </div>

        <div className="koraa-inset rounded-2xl p-5 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
          <div className="font-semibold text-zinc-900 dark:text-zinc-100">How to play:</div>
          <ul className="space-y-1.5 list-disc pl-4">
            <li>Read the clue and tap scrambled letter tiles to fill the answer slots.</li>
            <li>Tap any filled slot to send that letter back to the tray.</li>
            <li>Finish all 5 levels within 90 seconds — unused seconds convert into bonus points!</li>
          </ul>
        </div>

        <button
          type="button"
          onClick={startGame}
          className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4" />
          <span>Start 5-Level Word Challenge</span>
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
              Word Puzzle Complete
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-1">
              {score.toLocaleString()} pts
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Solved {solvedCount}/{rounds.length} words · Time left: {timeLeft}s · +{Math.round(score / 10)} KP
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
                `Scored ${score.toLocaleString()} pts (${solvedCount}/${rounds.length} words solved) in Koraa Word Scramble Arena!`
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
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="px-2.5 py-1 rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 font-semibold">
          Level {roundIdx + 1}/{rounds.length}
        </span>
        <div className="flex items-center gap-3 font-mono-tabular">
          <span
            className={`inline-flex items-center gap-1 font-bold ${
              timeLeft <= 15 ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-700 dark:text-zinc-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {timeLeft}s
          </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400">
            {score} pts
          </span>
        </div>
      </div>

      {currentRound && (
        <div className="space-y-4">
          <div className="koraa-inset rounded-2xl p-4 text-center space-y-1">
            <div className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
              Clue ({currentRound.word.length} letters)
            </div>
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {currentRound.clue}
            </p>
          </div>

          {/* Answer Slots */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {Array.from({ length: currentRound.word.length }).map((_, slotIdx) => {
              const tokenId = pickedIds[slotIdx];
              const token = poolTiles.find((t) => t.id === tokenId);
              return (
                <button
                  key={slotIdx}
                  type="button"
                  disabled={!token}
                  onClick={() => handleRemoveSlot(slotIdx)}
                  className={`w-11 h-12 sm:w-12 sm:h-13 rounded-xl font-display text-lg font-bold border transition-all ${
                    token
                      ? 'bg-emerald-700 text-white border-emerald-500 shadow-sm active:scale-95'
                      : 'koraa-inset text-zinc-400 border-dashed'
                  }`}
                >
                  {token ? token.char : ''}
                </button>
              );
            })}
          </div>

          {/* Letter Tray */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {poolTiles.map((tile) => {
              const used = pickedIds.includes(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used}
                  onClick={() => handlePickTile(tile.id)}
                  className={`min-w-[44px] h-12 px-3 rounded-xl font-display text-base font-bold border transition-all ${
                    used
                      ? 'opacity-25 koraa-inset cursor-default'
                      : 'koraa-surface text-zinc-950 dark:text-zinc-100 hover:border-emerald-500 active:scale-95 shadow-sm'
                  }`}
                >
                  {tile.char}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className="text-center text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {feedback}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPoolTiles((prev) => [...prev].sort(() => Math.random() - 0.5))}
              className="min-h-[40px] px-3 rounded-xl koraa-inset text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle</span>
            </button>
            <button
              type="button"
              disabled={hintUsed}
              onClick={handleHint}
              className="min-h-[40px] px-3 rounded-xl koraa-inset text-xs font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Hint</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPickedIds([]);
                setFeedback(null);
              }}
              className="min-h-[40px] px-3 rounded-xl koraa-inset text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={advanceRound}
              className="min-h-[40px] px-3 rounded-xl koraa-inset text-xs font-semibold text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>Skip</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
