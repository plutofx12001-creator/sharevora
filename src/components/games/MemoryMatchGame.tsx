import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Flame,
  Globe,
  Layers,
  Music,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';

interface CardItem {
  uid: number;
  pairId: string;
  label: string;
  flipped: boolean;
  matched: boolean;
}

const CARD_SYMBOLS = [
  { pairId: 'crown', label: 'Crown', Icon: Crown },
  { pairId: 'flame', label: 'Flame', Icon: Flame },
  { pairId: 'compass', label: 'Compass', Icon: Compass },
  { pairId: 'music', label: 'Music', Icon: Music },
  { pairId: 'globe', label: 'Globe', Icon: Globe },
  { pairId: 'sparkles', label: 'Spark', Icon: Sparkles },
  { pairId: 'zap', label: 'Bolt', Icon: Zap },
  { pairId: 'trophy', label: 'Cup', Icon: Trophy },
];

interface MemoryMatchGameProps {
  saving: boolean;
  onSaveScore: (score: number) => Promise<void>;
  onShareResult: (summary: string) => Promise<void>;
}

export const MemoryMatchGame: React.FC<MemoryMatchGameProps> = ({
  saving,
  onSaveScore,
  onShareResult,
}) => {
  const [boardMode, setBoardMode] = useState<'4x3' | '4x4'>('4x3');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [cards, setCards] = useState<CardItem[]>([]);
  const [openIndices, setOpenIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [locked, setLocked] = useState(false);
  const [scoreSaved, setScoreSaved] = useState(false);

  const pairTarget = boardMode === '4x3' ? 6 : 8;

  const startGame = () => {
    const chosen = CARD_SYMBOLS.slice(0, pairTarget);
    const deck = [...chosen, ...chosen]
      .map((item, idx) => ({
        uid: idx,
        pairId: item.pairId,
        label: item.label,
        flipped: false,
        matched: false,
      }))
      .sort(() => Math.random() - 0.5);

    setCards(deck);
    setOpenIndices([]);
    setMoves(0);
    setElapsedSec(0);
    setCombo(0);
    setScore(0);
    setLocked(false);
    setScoreSaved(false);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const handleFlip = (idx: number) => {
    if (phase !== 'playing' || locked) return;
    const card = cards[idx];
    if (!card || card.flipped || card.matched) return;

    const nextCards = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextOpen = [...openIndices, idx];
    setCards(nextCards);
    setOpenIndices(nextOpen);

    if (nextOpen.length === 2) {
      setMoves((m) => m + 1);
      const [aIdx, bIdx] = nextOpen;
      const cardA = nextCards[aIdx];
      const cardB = nextCards[bIdx];

      if (cardA.pairId === cardB.pairId) {
        const nextCombo = combo + 1;
        const pts = 110 + nextCombo * 25 + (boardMode === '4x4' ? 40 : 0);
        const matchedDeck = nextCards.map((c, i) =>
          i === aIdx || i === bIdx ? { ...c, matched: true } : c
        );
        setCards(matchedDeck);
        setOpenIndices([]);
        setCombo(nextCombo);
        setScore((s) => s + pts);

        if (matchedDeck.every((c) => c.matched)) {
          const speedBonus = Math.max(0, 240 - elapsedSec * 3);
          setScore((s) => s + speedBonus);
          setPhase('done');
        }
      } else {
        setCombo(0);
        setLocked(true);
        window.setTimeout(() => {
          setCards((curr) =>
            curr.map((c, i) =>
              i === aIdx || i === bIdx ? { ...c, flipped: false } : c
            )
          );
          setOpenIndices([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  const renderIcon = (pairId: string) => {
    const found = CARD_SYMBOLS.find((s) => s.pairId === pairId);
    const Icon = found?.Icon || Sparkles;
    return <Icon className="w-6 h-6" />;
  };

  if (phase === 'idle') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Memory Card Flip</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Uncover matching pairs quickly with as few flips as possible.
            </p>
          </div>
          <div className="flex items-center gap-1.5 p-1 rounded-xl koraa-inset">
            <button
              type="button"
              onClick={() => setBoardMode('4x3')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                boardMode === '4x3'
                  ? 'bg-emerald-700 text-white'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              4×3 (6 Pairs)
            </button>
            <button
              type="button"
              onClick={() => setBoardMode('4x4')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                boardMode === '4x4'
                  ? 'bg-amber-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              4×4 Pro (8 Pairs)
            </button>
          </div>
        </div>

        <div className="koraa-inset rounded-2xl p-5 space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
          <div className="font-semibold text-zinc-900 dark:text-zinc-100">How to play:</div>
          <p>
            Flip two cards per turn to locate matching Koraa symbols. Back-to-back pairs award combo points plus a speed bonus when the board clears.
          </p>
        </div>

        <button
          type="button"
          onClick={startGame}
          className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4" />
          <span>Deal {boardMode} Cards</span>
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
              Board Cleared ({boardMode})
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-1">
              {score.toLocaleString()} pts
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Completed in {moves} moves · {elapsedSec}s · +{Math.round(score / 10)} KP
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
                `Cleared the ${boardMode} Memory Card Flip board in ${moves} moves (${elapsedSec}s) for ${score.toLocaleString()} pts on Koraa!`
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
      <div className="flex items-center justify-between text-xs font-mono-tabular">
        <span className="text-zinc-500">
          Moves: <strong className="text-zinc-900 dark:text-zinc-100">{moves}</strong>
          {combo > 1 ? ` · ${combo}x Combo!` : ''}
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300">
            <Clock className="w-3.5 h-3.5" />
            {elapsedSec}s
          </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400">
            {score} pts
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2.5 max-w-[340px] w-full mx-auto">
        {cards.map((card, idx) => {
          const revealed = card.flipped || card.matched;
          return (
            <button
              key={card.uid}
              type="button"
              disabled={revealed || locked}
              onClick={() => handleFlip(idx)}
              aria-label={revealed ? card.label : `Hidden card ${idx + 1}`}
              className={`aspect-square min-h-[64px] rounded-2xl border flex items-center justify-center transition-all active:scale-95 ${
                card.matched
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : revealed
                  ? 'bg-amber-500 text-white border-amber-300'
                  : 'koraa-inset text-zinc-400 hover:border-emerald-500'
              }`}
            >
              {revealed ? renderIcon(card.pairId) : <span className="font-display font-bold">?</span>}
            </button>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={startGame}
          className="min-h-[40px] px-3.5 rounded-xl koraa-inset text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Redeal</span>
        </button>
      </div>
    </div>
  );
};
