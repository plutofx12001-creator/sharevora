import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Brain,
  Calendar,
  CheckCircle2,
  Compass,
  Film,
  Flame,
  Gamepad2,
  Grid,
  HelpCircle,
  Layers,
  Lock,
  Play,
  Radio,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Type,
  Users,
  Zap,
} from 'lucide-react';
import {
  AppTab,
  CommunityItem,
  GameId,
  GameMatchItem,
  GameScoreItem,
  PostItem,
  PublicProfile,
} from '../types';
import {
  computePlayerProgression,
  GAME_CATALOG,
  GAME_CATEGORIES,
  GameCategory,
  getGameTitle,
} from '../lib/gaming';
import { SafeImage } from './SafeImage';
import { TriviaQuizGame } from './games/TriviaQuizGame';
import { WordPuzzleGame } from './games/WordPuzzleGame';
import { NumberPuzzleGame } from './games/NumberPuzzleGame';
import { MemoryMatchGame } from './games/MemoryMatchGame';
import { StrategyDuelGame } from './games/StrategyDuelGame';

interface GamingArenaProps {
  scores: GameScoreItem[];
  allProfiles: PublicProfile[];
  friendAndFollowIds: Set<string>;
  shorts: PostItem[];
  communities: CommunityItem[];
  joinedCommunityIds: Set<string>;
  gameMatches: GameMatchItem[];
  currentUserId: string | null;
  playerName: string;
  playerCountry: string;
  onSaveScore: (gameId: GameId, score: number) => Promise<void>;
  onShareGameResult: (summary: string) => Promise<void>;
  onCreateGameMatch: (opponent: PublicProfile) => Promise<string | null>;
  onPlayGameMove: (match: GameMatchItem, cellIndex: number) => Promise<void>;
  onDeleteGameMatch: (matchId: string) => Promise<void>;
  onNavigateTab: (tab: AppTab) => void;
  onViewProfile: (uid: string) => void;
  onToggleJoinCommunity: (community: CommunityItem) => Promise<void>;
  onRequireSignIn: () => void;
}

const MEMORY_FREQS = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33];

function renderGameIcon(gameId: GameId) {
  switch (gameId) {
    case 'trivia-quiz':
      return <HelpCircle className="w-5 h-5" />;
    case 'word-puzzle':
      return <Type className="w-5 h-5" />;
    case 'number-puzzle':
      return <Grid className="w-5 h-5" />;
    case 'memory-match':
      return <Layers className="w-5 h-5" />;
    case 'tic-tac-arena':
      return <Swords className="w-5 h-5" />;
    case 'grid-blitz':
      return <Gamepad2 className="w-5 h-5" />;
    case 'memory-pattern':
      return <Brain className="w-5 h-5" />;
    case 'pulse-reflex':
      return <Zap className="w-5 h-5" />;
  }
}

export const GamingArena: React.FC<GamingArenaProps> = ({
  scores,
  allProfiles,
  friendAndFollowIds,
  shorts,
  communities,
  joinedCommunityIds,
  gameMatches,
  currentUserId,
  playerName,
  playerCountry,
  onSaveScore,
  onShareGameResult,
  onCreateGameMatch,
  onPlayGameMove,
  onDeleteGameMatch,
  onNavigateTab,
  onViewProfile,
  onToggleJoinCommunity,
  onRequireSignIn,
}) => {
  const [viewMode, setViewMode] = useState<'lobby' | 'play'>('lobby');
  const [activeGame, setActiveGame] = useState<GameId>('trivia-quiz');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('All');
  const [leaderboardScope, setLeaderboardScope] = useState<'global' | 'friends'>('global');

  // Stage 1 Game 1: Grid Blitz (20s combo target arcade)
  const [blitzRunning, setBlitzRunning] = useState(false);
  const [blitzTimeLeft, setBlitzTimeLeft] = useState(20);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [targetCell, setTargetCell] = useState<number>(5);
  const [bonusCell, setBonusCell] = useState<number | null>(null);
  const [blitzFinished, setBlitzFinished] = useState(false);

  // Stage 1 Game 2: Memory Pattern (3x3 sequence recall)
  const [memPhase, setMemPhase] = useState<'idle' | 'showing' | 'input' | 'gameover'>('idle');
  const [memSequence, setMemSequence] = useState<number[]>([]);
  const [memUserIdx, setMemUserIdx] = useState(0);
  const [memLitTile, setMemLitTile] = useState<number | null>(null);
  const [memScore, setMemScore] = useState(0);
  const [memRound, setMemRound] = useState(0);
  const memTimerIds = useRef<number[]>([]);

  // Stage 1 Game 3: Pulse Reflex (Best of 3 rounds)
  const [reflexPhase, setReflexPhase] = useState<'idle' | 'waiting' | 'ready' | 'round-done' | 'done'>('idle');
  const [reflexRounds, setReflexRounds] = useState<number[]>([]);
  const [reflexScore, setReflexScore] = useState<number>(0);
  const reflexStartRef = useRef<number>(0);
  const reflexTimerRef = useRef<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playTone = (freq: number, duration = 0.14) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + 0.01);
    } catch {
      // Ignore audio errors on muted devices
    }
  };

  useEffect(() => {
    if (!blitzRunning) return;
    if (blitzTimeLeft <= 0) {
      setBlitzRunning(false);
      setBlitzFinished(true);
      return;
    }
    const timer = window.setInterval(() => {
      setBlitzTimeLeft((t) => t - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [blitzRunning, blitzTimeLeft]);

  const clearMemTimers = () => {
    memTimerIds.current.forEach((id) => window.clearTimeout(id));
    memTimerIds.current = [];
  };

  useEffect(() => {
    return () => {
      if (reflexTimerRef.current) window.clearTimeout(reflexTimerRef.current);
      clearMemTimers();
      if (audioCtxRef.current) void audioCtxRef.current.close();
    };
  }, []);

  const openGame = (gameId: GameId) => {
    setActiveGame(gameId);
    setViewMode('play');
    setSavedFeedback(null);
    setShareFeedback(null);
  };

  // --- GRID BLITZ ---
  const startBlitz = () => {
    setBlitzScore(0);
    setBlitzStreak(0);
    setBlitzTimeLeft(20);
    setBlitzFinished(false);
    setSavedFeedback(null);
    setTargetCell(Math.floor(Math.random() * 16));
    setBonusCell(null);
    setBlitzRunning(true);
  };

  const handleTapCell = (index: number) => {
    if (!blitzRunning) return;
    if (index === targetCell || index === bonusCell) {
      const isBonus = index === bonusCell;
      const nextStreak = blitzStreak + 1;
      const points = (isBonus ? 90 : 45) + Math.min(nextStreak * 6, 72);
      setBlitzScore((s) => s + points);
      setBlitzStreak(nextStreak);
      playTone(isBonus ? 660 : 440 + Math.min(nextStreak * 18, 220), 0.1);

      let nextTarget = Math.floor(Math.random() * 16);
      if (nextTarget === index) nextTarget = (index + 5) % 16;
      setTargetCell(nextTarget);

      if (nextStreak % 5 === 0) {
        let nextBonus = Math.floor(Math.random() * 16);
        if (nextBonus === nextTarget) nextBonus = (nextTarget + 3) % 16;
        setBonusCell(nextBonus);
      } else {
        setBonusCell(null);
      }
    } else {
      setBlitzStreak(0);
      setBlitzScore((s) => Math.max(0, s - 15));
      playTone(150, 0.14);
    }
  };

  // --- MEMORY PATTERN ---
  const playSequence = (seq: number[]) => {
    clearMemTimers();
    setMemPhase('showing');
    setMemLitTile(null);
    seq.forEach((tile, stepIdx) => {
      const tOn = window.setTimeout(() => {
        setMemLitTile(tile);
        playTone(MEMORY_FREQS[tile], 0.22);
      }, 420 + stepIdx * 520);
      const tOff = window.setTimeout(() => {
        setMemLitTile(null);
      }, 420 + stepIdx * 520 + 300);
      memTimerIds.current.push(tOn, tOff);
    });
    const tDone = window.setTimeout(() => {
      setMemLitTile(null);
      setMemUserIdx(0);
      setMemPhase('input');
    }, 450 + seq.length * 520);
    memTimerIds.current.push(tDone);
  };

  const startMemory = () => {
    setSavedFeedback(null);
    setMemScore(0);
    setMemRound(1);
    const first = [Math.floor(Math.random() * 9)];
    setMemSequence(first);
    playSequence(first);
  };

  const handleMemoryTileTap = (tile: number) => {
    if (memPhase !== 'input') return;
    setMemLitTile(tile);
    window.setTimeout(() => setMemLitTile(null), 180);

    if (tile === memSequence[memUserIdx]) {
      playTone(MEMORY_FREQS[tile], 0.16);
      const nextIdx = memUserIdx + 1;
      if (nextIdx === memSequence.length) {
        const roundPts = 100 + memRound * 40;
        setMemScore((prev) => prev + roundPts);
        const nextRound = memRound + 1;
        setMemRound(nextRound);
        const nextSeq = [...memSequence, Math.floor(Math.random() * 9)];
        setMemSequence(nextSeq);
        const tNext = window.setTimeout(() => playSequence(nextSeq), 450);
        memTimerIds.current.push(tNext);
      } else {
        setMemUserIdx(nextIdx);
      }
    } else {
      playTone(140, 0.28);
      setMemPhase('gameover');
    }
  };

  // --- PULSE REFLEX ---
  const triggerReflexWait = () => {
    if (reflexTimerRef.current) window.clearTimeout(reflexTimerRef.current);
    setReflexPhase('waiting');
    const delay = 1200 + Math.floor(Math.random() * 2000);
    reflexTimerRef.current = window.setTimeout(() => {
      reflexStartRef.current = performance.now();
      setReflexPhase('ready');
    }, delay);
  };

  const startReflexMatch = () => {
    setSavedFeedback(null);
    setReflexRounds([]);
    setReflexScore(0);
    triggerReflexWait();
  };

  const handleReflexTap = () => {
    if (reflexPhase === 'waiting') {
      if (reflexTimerRef.current) window.clearTimeout(reflexTimerRef.current);
      playTone(150, 0.2);
      setSavedFeedback('Too early! Wait for emerald green before tapping.');
      setReflexPhase('round-done');
      return;
    }
    if (reflexPhase === 'ready') {
      const elapsed = Math.round(performance.now() - reflexStartRef.current);
      playTone(587.33, 0.12);
      const updated = [...reflexRounds, elapsed];
      setReflexRounds(updated);
      if (updated.length >= 3) {
        const avg = Math.round(updated.reduce((a, b) => a + b, 0) / updated.length);
        const computed = Math.max(150, 1400 - avg * 2);
        setReflexScore(computed);
        setReflexPhase('done');
      } else {
        setReflexPhase('round-done');
      }
    }
  };

  const submitScoreToBoard = async (gameId: GameId, scoreVal: number) => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    setSaving(true);
    try {
      await onSaveScore(gameId, scoreVal);
      setSavedFeedback(
        `Saved ${scoreVal.toLocaleString()} pts (+${Math.round(scoreVal / 10)} KP) to the live leaderboard!`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleShareResult = async (summary: string) => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    await onShareGameResult(summary);
    setShareFeedback('Shared your match result to the Koraa Social Feed!');
  };

  const progression = useMemo(
    () => computePlayerProgression(scores, currentUserId),
    [scores, currentUserId]
  );

  const personalBestMap = useMemo(() => {
    const map = new Map<GameId, number>();
    const uid = currentUserId || 'guest';
    scores
      .filter((s) => s.userId === uid)
      .forEach((s) => {
        const prev = map.get(s.gameId) || 0;
        if (s.score > prev) map.set(s.gameId, s.score);
      });
    return map;
  }, [scores, currentUserId]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAME_CATALOG.filter((g) => {
      if (selectedCategory !== 'All' && g.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const filteredLeaderboard = useMemo(() => {
    return [...scores]
      .filter((s) => s.gameId === activeGame)
      .filter((s) => {
        if (leaderboardScope === 'global') return true;
        if (currentUserId && s.userId === currentUserId) return true;
        return friendAndFollowIds.has(s.userId);
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }, [scores, activeGame, leaderboardScope, currentUserId, friendAndFollowIds]);

  const seasonTopPlayers = useMemo(() => {
    const map = new Map<string, { name: string; country: string; kp: number }>();
    scores.forEach((s) => {
      if (leaderboardScope === 'friends') {
        const isSelfOrFriend =
          (currentUserId && s.userId === currentUserId) || friendAndFollowIds.has(s.userId);
        if (!isSelfOrFriend) return;
      }
      const prev = map.get(s.userId) || {
        name: s.playerName,
        country: s.playerCountry,
        kp: 0,
      };
      prev.kp += Math.round(s.score / 10);
      map.set(s.userId, prev);
    });
    return Array.from(map.entries())
      .map(([uid, v]) => ({ uid, ...v }))
      .sort((a, b) => b.kp - a.kp)
      .slice(0, 5);
  }, [scores, leaderboardScope, currentUserId, friendAndFollowIds]);

  const activeCatalogItem = GAME_CATALOG.find((g) => g.id === activeGame) || GAME_CATALOG[0];

  const myActiveTurnCount = useMemo(
    () =>
      gameMatches.filter(
        (m) => currentUserId && m.status === 'active' && m.turnUid === currentUserId
      ).length,
    [gameMatches, currentUserId]
  );

  const popularCreators = useMemo(
    () =>
      [...allProfiles]
        .sort((a, b) => b.followersCount - a.followersCount)
        .slice(0, 4),
    [allProfiles]
  );

  const dailyChallenges = useMemo(
    () => [
      {
        id: 'daily_play',
        title: 'Daily Double Match',
        desc: 'Play & record 2 game scores today',
        progress: Math.min(2, progression.dailyMatches),
        target: 2,
        rewardLabel: '+20 Bonus Skill Status',
      },
      {
        id: 'weekly_explore',
        title: 'Weekly All-Rounder',
        desc: 'Play 3 different Koraa games',
        progress: Math.min(3, progression.distinctGamesCount),
        target: 3,
        rewardLabel: 'Unlocks All-Rounder Path',
      },
      {
        id: 'high_mark',
        title: 'High-Score Challenger',
        desc: 'Hit 800+ points in any single game',
        progress: progression.bestScore >= 800 ? 1 : 0,
        target: 1,
        rewardLabel: 'Competitor Milestone',
      },
    ],
    [progression]
  );

  return (
    <div className="space-y-6">
      {/* Header & Player Progression Banner */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Koraa Gaming &amp; Entertainment Hub · {playerCountry}</span>
            </div>
            <h1 className="font-display text-2xl md:text-[26px] font-bold text-zinc-950 dark:text-zinc-50">
              Play, Compete &amp; Explore Entertainment
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              {GAME_CATALOG.length} instant playable games, live turn-based friend challenges, achievements, and trending creator entertainment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              onClick={() => setViewMode('lobby')}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold transition-colors ${
                viewMode === 'lobby'
                  ? 'bg-emerald-700 text-white'
                  : 'koraa-inset text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Game Lobby ({GAME_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('play')}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'play'
                  ? 'bg-emerald-700 text-white'
                  : 'koraa-inset text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Active Stage: {activeCatalogItem.title}</span>
            </button>
          </div>
        </div>

        {/* Player Level & Points Progress Strip */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center koraa-inset rounded-2xl p-4">
          <div className="md:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                Level {progression.level} · {progression.levelTitle}
              </span>
              <span className="font-mono-tabular text-emerald-700 dark:text-emerald-400 font-bold">
                {progression.kp.toLocaleString()} / {progression.nextLevelKp.toLocaleString()} KP
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${progression.levelProgressPct}%` }}
              />
            </div>
            <div className="text-[11px] text-zinc-500">
              {playerName} · Koraa Points (KP) measure skill &amp; achievements (non-monetary).
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-3 gap-2 text-center">
            <div className="koraa-surface rounded-xl py-2.5 px-2">
              <div className="text-base sm:text-lg font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                {progression.matchesPlayed}
              </div>
              <div className="text-[11px] text-zinc-500">Matches Saved</div>
            </div>
            <div className="koraa-surface rounded-xl py-2.5 px-2">
              <div className="text-base sm:text-lg font-bold font-mono-tabular text-amber-600 dark:text-amber-400">
                {progression.badges.filter((b) => b.earned).length}/{progression.badges.length}
              </div>
              <div className="text-[11px] text-zinc-500">Badges Earned</div>
            </div>
            <div className="koraa-surface rounded-xl py-2.5 px-2">
              <div className="text-base sm:text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
                {myActiveTurnCount}
              </div>
              <div className="text-[11px] text-zinc-500">Your Live Turns</div>
            </div>
          </div>
        </div>
      </section>

      {viewMode === 'lobby' ? (
        <>
          {/* Game Lobby Search & Category Filters */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search trivia, word, 2048, memory, strategy..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl koraa-surface text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {GAME_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      selectedCategory === cat
                        ? 'bg-zinc-950 text-white dark:bg-emerald-700'
                        : 'koraa-surface text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Featured Banner */}
            {selectedCategory === 'All' && !searchQuery.trim() && (
              <div className="rounded-2xl bg-gradient-to-br from-emerald-900 via-zinc-900 to-zinc-950 text-white p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-emerald-500/20">
                <div className="space-y-1.5 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Featured Arena Pick</span>
                  </div>
                  <h2 className="font-display text-xl font-bold">
                    Strategy Duel 3×3 &amp; Koraa Global Trivia
                  </h2>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Challenge friends to live turn-based matches synced via Firestore, or test your speed across Nigeria &amp; global trivia rounds.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openGame('tic-tac-arena')}
                    className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Play Strategy Duel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openGame('trivia-quiz')}
                    className="min-h-[44px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <HelpCircle className="w-4 h-4" />
                    <span>Start Trivia</span>
                  </button>
                </div>
              </div>
            )}

            {/* Game Cards Grid */}
            {filteredGames.length === 0 ? (
              <div className="koraa-surface rounded-2xl p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  No games matched "{searchQuery}"
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                >
                  Show All Games
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredGames.map((game) => {
                  const best = personalBestMap.get(game.id) || 0;
                  return (
                    <article
                      key={game.id}
                      className="koraa-surface rounded-2xl p-4 flex flex-col justify-between gap-4 hover:border-emerald-500/40 transition-colors"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="w-10 h-10 rounded-xl bg-emerald-600/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                            {renderGameIcon(game.id)}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md koraa-inset text-zinc-600 dark:text-zinc-300">
                              {game.category}
                            </span>
                            {game.featured && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                Featured
                              </span>
                            )}
                          </div>
                        </div>

                        <div>
                          <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
                            {game.title}
                          </h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-2">
                            {game.subtitle}
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
                          <span>{game.difficulty} · {game.durationLabel}</span>
                          {best > 0 && (
                            <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                              Best: {best.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openGame(game.id)}
                        className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Play Now</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : (
        /* PLAYABLE STAGE + LIVE LEADERBOARD */
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setViewMode('lobby')}
              className="min-h-[40px] px-3.5 rounded-xl koraa-surface text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Game Lobby</span>
            </button>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
              {GAME_CATALOG.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => openGame(g.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    activeGame === g.id
                      ? 'bg-emerald-700 text-white'
                      : 'koraa-surface text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {g.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 koraa-surface rounded-2xl p-5 flex flex-col justify-between space-y-4">
              {activeGame === 'trivia-quiz' && (
                <TriviaQuizGame
                  saving={saving}
                  onSaveScore={(score) => submitScoreToBoard('trivia-quiz', score)}
                  onShareResult={handleShareResult}
                />
              )}

              {activeGame === 'word-puzzle' && (
                <WordPuzzleGame
                  saving={saving}
                  onSaveScore={(score) => submitScoreToBoard('word-puzzle', score)}
                  onShareResult={handleShareResult}
                />
              )}

              {activeGame === 'number-puzzle' && (
                <NumberPuzzleGame
                  saving={saving}
                  onSaveScore={(score) => submitScoreToBoard('number-puzzle', score)}
                  onShareResult={handleShareResult}
                />
              )}

              {activeGame === 'memory-match' && (
                <MemoryMatchGame
                  saving={saving}
                  onSaveScore={(score) => submitScoreToBoard('memory-match', score)}
                  onShareResult={handleShareResult}
                />
              )}

              {activeGame === 'tic-tac-arena' && (
                <StrategyDuelGame
                  currentUserId={currentUserId}
                  playerName={playerName}
                  profiles={allProfiles}
                  matches={gameMatches}
                  saving={saving}
                  onRequireSignIn={onRequireSignIn}
                  onCreateMatch={onCreateGameMatch}
                  onPlayMatchMove={onPlayGameMove}
                  onDeleteMatch={onDeleteGameMatch}
                  onSaveScore={(score) => submitScoreToBoard('tic-tac-arena', score)}
                  onShareResult={handleShareResult}
                />
              )}

              {activeGame === 'grid-blitz' && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                        Grid Blitz (20s Combo)
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Tap the emerald tile (amber bonus = 2x). Streaks boost score!
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-right font-mono-tabular">
                      <div>
                        <div className="text-[11px] text-zinc-500">Time</div>
                        <div className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
                          {blitzTimeLeft}s
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-zinc-500">Score</div>
                        <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                          {blitzScore}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2.5 max-w-[340px] w-full mx-auto">
                    {Array.from({ length: 16 }).map((_, idx) => {
                      const isTarget = blitzRunning && idx === targetCell;
                      const isBonus = blitzRunning && idx === bonusCell;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!blitzRunning}
                          onClick={() => handleTapCell(idx)}
                          aria-label={`Grid tile ${idx + 1}`}
                          className={`aspect-square min-h-[60px] rounded-2xl border transition-transform active:scale-95 ${
                            isTarget
                              ? 'bg-emerald-600 border-emerald-400 shadow-lg shadow-emerald-600/25'
                              : isBonus
                              ? 'bg-amber-500 border-amber-300 shadow-lg shadow-amber-500/25'
                              : 'koraa-inset'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-tabular">
                      Streak: {blitzStreak} · {playerName}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {blitzFinished && blitzScore > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => submitScoreToBoard('grid-blitz', blitzScore)}
                            className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                          >
                            {saving ? 'Saving...' : 'Save Score'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleShareResult(
                                `Scored ${blitzScore} pts in Grid Blitz (20s Combo) on Koraa!`
                              )
                            }
                            className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={startBlitz}
                        className="min-h-[44px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        {blitzRunning ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        <span>{blitzRunning ? 'Restart' : blitzFinished ? 'Play Again' : 'Start Match'}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {activeGame === 'memory-pattern' && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-1.5">
                        <Brain className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                        <span>Memory Pattern</span>
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Watch the glowing pads, then repeat the exact sequence.
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-right font-mono-tabular">
                      <div>
                        <div className="text-[11px] text-zinc-500">Round</div>
                        <div className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
                          {memRound}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-zinc-500">Score</div>
                        <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                          {memScore}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 max-w-[300px] w-full mx-auto">
                    {Array.from({ length: 9 }).map((_, idx) => {
                      const lit = memLitTile === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={memPhase !== 'input'}
                          onClick={() => handleMemoryTileTap(idx)}
                          aria-label={`Memory pad ${idx + 1}`}
                          className={`aspect-square min-h-[76px] rounded-2xl border transition-all duration-150 active:scale-95 ${
                            lit
                              ? 'bg-emerald-500 border-emerald-300 shadow-lg shadow-emerald-500/35 scale-[1.03]'
                              : 'koraa-inset'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      {memPhase === 'idle' && 'Tap Start Sequence to begin Round 1.'}
                      {memPhase === 'showing' && 'Watch the sequence carefully...'}
                      {memPhase === 'input' &&
                        `Your turn: ${memUserIdx}/${memSequence.length} matched`}
                      {memPhase === 'gameover' && `Game over at Round ${memRound}! Final: ${memScore} pts`}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {memPhase === 'gameover' && memScore > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => submitScoreToBoard('memory-pattern', memScore)}
                            className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                          >
                            {saving ? 'Saving...' : 'Save Score'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleShareResult(
                                `Reached Round ${memRound} with ${memScore} pts in Koraa Memory Pattern!`
                              )
                            }
                            className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={startMemory}
                        className="min-h-[44px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Play className="w-4 h-4" />
                        <span>{memPhase === 'idle' ? 'Start Sequence' : 'New Game'}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {activeGame === 'pulse-reflex' && (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                        Pulse Reflex (Best of 3)
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Wait for the pad to turn emerald green, then tap immediately.
                      </p>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <div className="text-[11px] text-zinc-500">Round</div>
                      <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                        {Math.min(3, reflexRounds.length + (reflexPhase === 'done' ? 0 : 1))}/3
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={
                      reflexPhase === 'idle' || reflexPhase === 'done'
                        ? startReflexMatch
                        : reflexPhase === 'round-done'
                        ? () => {
                            setSavedFeedback(null);
                            triggerReflexWait();
                          }
                        : handleReflexTap
                    }
                    className={`w-full min-h-[240px] rounded-2xl flex flex-col items-center justify-center gap-2 text-center p-6 transition-colors active:scale-[0.99] ${
                      reflexPhase === 'ready'
                        ? 'bg-emerald-600 text-white'
                        : reflexPhase === 'waiting'
                        ? 'bg-amber-600 text-white'
                        : 'koraa-inset text-zinc-950 dark:text-zinc-100'
                    }`}
                  >
                    <Zap className="w-8 h-8" />
                    <span className="font-display text-xl font-bold">
                      {reflexPhase === 'idle' && 'Tap to Start 3-Round Match'}
                      {reflexPhase === 'waiting' && 'Hold steady... wait for green'}
                      {reflexPhase === 'ready' && 'TAP NOW!'}
                      {reflexPhase === 'round-done' &&
                        `Recorded ${reflexRounds[reflexRounds.length - 1] ?? '--'} ms · Tap for Next Round`}
                      {reflexPhase === 'done' &&
                        `${reflexScore} pts (Avg ${Math.round(
                          reflexRounds.reduce((a, b) => a + b, 0) / Math.max(1, reflexRounds.length)
                        )} ms) · Tap to Retry`}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-mono-tabular text-zinc-500">
                      Splits:{' '}
                      {reflexRounds.length > 0
                        ? reflexRounds.map((ms) => `${ms}ms`).join(' · ')
                        : 'No splits yet'}
                    </div>
                    {reflexPhase === 'done' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => submitScoreToBoard('pulse-reflex', reflexScore)}
                          className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                        >
                          {saving ? 'Saving...' : 'Save Score'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleShareResult(
                              `Posted ${reflexScore} pts in Pulse Reflex on Koraa!`
                            )
                          }
                          className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}

              {(savedFeedback || shareFeedback) && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                  {shareFeedback || savedFeedback}
                </div>
              )}
            </div>

            {/* Live Per-Game & Friends Leaderboard */}
            <aside className="lg:col-span-5 koraa-surface rounded-2xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-600" />
                      <span>Leaderboard</span>
                    </h2>
                    <div className="text-[11px] text-zinc-500">
                      {activeCatalogItem.title}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 p-1 rounded-xl koraa-inset text-[11px]">
                    <button
                      type="button"
                      onClick={() => setLeaderboardScope('global')}
                      className={`min-h-[32px] px-2.5 rounded-lg font-semibold ${
                        leaderboardScope === 'global'
                          ? 'bg-emerald-700 text-white'
                          : 'text-zinc-500'
                      }`}
                    >
                      Global
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeaderboardScope('friends')}
                      className={`min-h-[32px] px-2.5 rounded-lg font-semibold ${
                        leaderboardScope === 'friends'
                          ? 'bg-emerald-700 text-white'
                          : 'text-zinc-500'
                      }`}
                    >
                      Friends
                    </button>
                  </div>
                </div>

                {filteredLeaderboard.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4">
                    {leaderboardScope === 'friends'
                      ? 'None of your friends or followed players have posted a score here yet.'
                      : 'No scores posted for this game yet. Complete a match to claim #1!'}
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
                    {filteredLeaderboard.map((entry, idx) => (
                      <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 text-xs font-mono-tabular font-bold text-zinc-500">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                              {entry.playerName}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {entry.playerCountry}
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                          {entry.score.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl koraa-inset p-3.5 text-[11px] text-zinc-500 dark:text-zinc-400 space-y-1">
                <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Game Instructions
                </div>
                <p>{activeCatalogItem.instructions}</p>
              </div>
            </aside>
          </div>
        </section>
      )}

      {/* Daily & Weekly Challenges + Competition Pool Transparency */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Daily &amp; Weekly Skill Challenges</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Track progress from your saved match history. All active competitions are free skill-only contests.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLeaderboardScope('global')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                leaderboardScope === 'global'
                  ? 'bg-emerald-700 text-white'
                  : 'koraa-inset text-zinc-600 dark:text-zinc-300'
              }`}
            >
              Global Standings
            </button>
            <button
              type="button"
              onClick={() => setLeaderboardScope('friends')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                leaderboardScope === 'friends'
                  ? 'bg-emerald-700 text-white'
                  : 'koraa-inset text-zinc-600 dark:text-zinc-300'
              }`}
            >
              Friends Only
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {dailyChallenges.map((ch) => {
            const done = ch.progress >= ch.target;
            const pct = Math.round((ch.progress / ch.target) * 100);
            return (
              <div key={ch.id} className="koraa-inset rounded-xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {ch.title}
                  </div>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{ch.desc}</p>
                <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${done ? 'bg-emerald-600' : 'bg-amber-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono-tabular font-semibold text-zinc-700 dark:text-zinc-300">
                    {ch.progress}/{ch.target}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    {done ? 'Completed' : ch.rewardLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Strict Separation of Free Skill Competitions vs Future Sponsored Prize Pools */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-1">
            <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Free Skill Competitions (Active Now)</span>
            </div>
            <p className="text-xs text-emerald-800/90 dark:text-emerald-200/80 leading-relaxed">
              Earn Koraa Points (KP), unlock achievement badges, level up your player rank, and compete on Global &amp; Friends leaderboards free of charge. KP points are non-monetary skill rewards.
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-1">
            <div className="text-xs font-bold text-amber-900 dark:text-amber-300 inline-flex items-center gap-1.5">
              <Lock className="w-4 h-4" />
              <span>Sponsored Prize Tournaments (Future Integration)</span>
            </div>
            <p className="text-xs text-amber-800/90 dark:text-amber-200/80 leading-relaxed">
              Cash-prize events are disabled until licensed sponsor escrow, KYC verification, and Paystack / Stripe payout rails are connected. No cash balances or prizes are implied in Stage 3.
            </p>
          </div>
        </div>

        {/* Overall Season KP Standings */}
        {seasonTopPlayers.length > 0 && (
          <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-500">
              {leaderboardScope === 'friends'
                ? 'Friends & Network KP Standings'
                : 'Overall Season KP Standings'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {seasonTopPlayers.map((sp, i) => (
                <div key={sp.uid} className="koraa-inset rounded-xl p-3 text-xs">
                  <div className="font-mono-tabular text-[11px] text-zinc-500">#{i + 1}</div>
                  <div className="font-semibold text-zinc-950 dark:text-zinc-100 truncate mt-0.5">
                    {sp.name}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">{sp.country}</div>
                  <div className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400 mt-1">
                    {sp.kp.toLocaleString()} KP
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Rewards: Achievement Badges & Recent Match History */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <span>Achievements, Badges &amp; Match History</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Your badges, level, and game history also appear on your Koraa profile.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="min-h-[36px] px-3 rounded-lg koraa-inset text-xs font-semibold text-emerald-700 dark:text-emerald-400"
          >
            View on Profile
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {progression.badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-xl p-3.5 border text-xs space-y-1 ${
                badge.earned
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                  : 'koraa-inset border-transparent opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                  {badge.title}
                </span>
                {badge.earned ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                )}
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {badge.description}
              </p>
              <div className="text-[11px] font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 pt-0.5">
                {badge.progressLabel}
              </div>
            </div>
          ))}
        </div>

        {progression.recentHistory.length > 0 && (
          <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-2">
            <h3 className="text-xs font-semibold text-zinc-500">Your Recent Match History</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {progression.recentHistory.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="koraa-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {getGameTitle(item.gameId)}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      +{Math.round(item.score / 10)} KP earned
                    </div>
                  </div>
                  <div className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    {item.score.toLocaleString()} pts
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Entertainment Discovery Hub */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Entertainment, Creators &amp; Community Challenges</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Jump straight from gaming into trending short videos, live rooms, popular creators, and community events.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('videos')}
              className="min-h-[38px] px-3 rounded-xl koraa-inset text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Film className="w-3.5 h-3.5 text-emerald-600" />
              <span>Videos</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('live')}
              className="min-h-[38px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Live Stage</span>
            </button>
          </div>
        </div>

        {/* Trending Short Videos + Live Stage */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {shorts.slice(0, 2).map((short) => (
            <button
              key={short.id}
              type="button"
              onClick={() => onNavigateTab('videos')}
              className="koraa-inset rounded-xl p-3.5 text-left flex flex-col justify-between gap-2.5 hover:border-emerald-500/40 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Film className="w-3.5 h-3.5" />
                  Trending Short
                </span>
                <span>{short.likesCount} likes</span>
              </div>
              <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 line-clamp-2">
                {short.caption}
              </p>
              <div className="text-[11px] text-zinc-500 truncate">
                {short.authorName} · {short.region}
              </div>
            </button>
          ))}

          <button
            type="button"
            onClick={() => onNavigateTab('live')}
            className="rounded-xl bg-gradient-to-br from-rose-950 via-zinc-900 to-zinc-950 text-white p-4 text-left flex flex-col justify-between gap-2 border border-rose-500/30"
          >
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
              <Radio className="w-3.5 h-3.5" />
              <span>LIVE ENTERTAINMENT STAGE</span>
            </div>
            <div className="text-sm font-bold">
              Host Live Streams, Music Sessions &amp; Fan Q&amp;A
            </div>
            <div className="text-[11px] text-zinc-300">Tap to enter Live Stage →</div>
          </button>
        </div>

        {/* Popular Creators */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-zinc-500">Popular Creators</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {popularCreators.map((creator) => (
              <button
                key={creator.uid}
                type="button"
                onClick={() => onViewProfile(creator.uid)}
                className="koraa-inset rounded-xl p-3 flex items-center gap-3 text-left hover:border-emerald-500/40 transition-colors"
              >
                <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-zinc-200 dark:border-white/10">
                  <SafeImage
                    src={creator.avatarUrl}
                    alt={creator.displayName}
                    className="w-full h-full object-cover"
                    fallbackLabel={creator.displayName.slice(0, 2).toUpperCase()}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                    {creator.displayName}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    {creator.followersCount.toLocaleString()} followers · {creator.country}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Community Challenges */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-zinc-500">Community Events &amp; Challenges</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('communities')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Browse All Communities
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {communities.slice(0, 3).map((comm) => {
              const joined = joinedCommunityIds.has(comm.id);
              return (
                <div
                  key={comm.id}
                  className="koraa-inset rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-emerald-600" />
                        {comm.membersCount.toLocaleString()} members
                      </span>
                      <span>{comm.region}</span>
                    </div>
                    <div className="text-xs font-bold text-zinc-950 dark:text-zinc-100 truncate">
                      {comm.name}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                      Event: {comm.nextEventTitle || 'Weekly Community Meetup'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onToggleJoinCommunity(comm)}
                      className={`flex-1 min-h-[36px] rounded-lg text-xs font-semibold ${
                        joined
                          ? 'koraa-surface text-zinc-700 dark:text-zinc-300'
                          : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      }`}
                    >
                      {joined ? 'Joined' : 'Join'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('communities')}
                      className="min-h-[36px] px-3 rounded-lg koraa-surface text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Open
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
