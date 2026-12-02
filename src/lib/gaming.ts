import { GameId, GameScoreItem } from '../types';

export type GameCategory =
  | 'All'
  | 'Quiz & Trivia'
  | 'Word & Puzzle'
  | 'Memory & Reflex'
  | 'Strategy & Multiplayer'
  | 'Arcade';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  subtitle: string;
  category: Exclude<GameCategory, 'All'>;
  difficulty: 'Casual' | 'Medium' | 'Competitive' | 'Multiplayer';
  durationLabel: string;
  featured: boolean;
  instructions: string;
  badgeHint: string;
}

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'trivia-quiz',
    title: 'Koraa Global Trivia',
    subtitle: 'Afrobeats, Nigeria, tech, geography & world knowledge.',
    category: 'Quiz & Trivia',
    difficulty: 'Competitive',
    durationLabel: '8 Questions · 15s Timer',
    featured: true,
    instructions:
      'Answer 8 timed multiple-choice questions across global and African culture, tech, geography, and science. Faster answers and streaks earn higher multipliers.',
    badgeHint: 'Trivia Buff badge unlocked on your first quiz finish',
  },
  {
    id: 'word-puzzle',
    title: 'Word Scramble Arena',
    subtitle: 'Tap letter tiles to crack progressive word rounds.',
    category: 'Word & Puzzle',
    difficulty: 'Medium',
    durationLabel: '5 Levels · 90s Timer',
    featured: true,
    instructions:
      'Tap the scrambled letter tiles in the right order to solve each clue across 5 levels. Use Hint if stuck or Shuffle to view letters differently.',
    badgeHint: 'Wordsmith badge unlocked at 600+ pts',
  },
  {
    id: 'number-puzzle',
    title: 'Number Merge 2048',
    subtitle: 'Swipe or tap arrows to merge matching number tiles.',
    category: 'Word & Puzzle',
    difficulty: 'Competitive',
    durationLabel: '4×4 Grid · Endless Strategy',
    featured: true,
    instructions:
      'Use swipe gestures or the large on-screen arrow buttons to slide tiles. Matching numbers merge and double (2 → 4 → 8 → ... → 2048). Finish any time to bank your score.',
    badgeHint: 'Puzzle Solver badge unlocked when reaching the 64+ tile',
  },
  {
    id: 'memory-match',
    title: 'Memory Card Flip',
    subtitle: 'Flip cards and clear matching pairs in minimum moves.',
    category: 'Memory & Reflex',
    difficulty: 'Casual',
    durationLabel: '4×3 or 4×4 Board',
    featured: false,
    instructions:
      'Flip two cards per turn to uncover matching pairs. Consecutive matches build a combo bonus, and finishing quickly boosts your final score.',
    badgeHint: 'Sharp Mind badge unlocked with 700+ pts',
  },
  {
    id: 'tic-tac-arena',
    title: 'Strategy Duel 3×3',
    subtitle: 'Live turn-based friend challenges or smart Strategy Bot.',
    category: 'Strategy & Multiplayer',
    difficulty: 'Multiplayer',
    durationLabel: 'Turn-Based · Live or Solo',
    featured: true,
    instructions:
      'Challenge a verified Koraa friend to a live turn-based match saved in Firestore, or practice immediately against the Casual/Master Strategy Bot.',
    badgeHint: 'Strategist badge unlocked on your first recorded duel',
  },
  {
    id: 'grid-blitz',
    title: 'Grid Blitz',
    subtitle: '20-second combo tap challenge with bonus amber tiles.',
    category: 'Arcade',
    difficulty: 'Competitive',
    durationLabel: '20s Sprint',
    featured: false,
    instructions:
      'Tap glowing emerald tiles before the 20-second clock runs out. Every 5-hit streak spawns a 2× amber bonus tile!',
    badgeHint: 'Fast Fingers streak challenge',
  },
  {
    id: 'memory-pattern',
    title: 'Memory Pattern',
    subtitle: 'Audio-visual 3×3 sequence recall rounds.',
    category: 'Memory & Reflex',
    difficulty: 'Medium',
    durationLabel: 'Endless Rounds',
    featured: false,
    instructions:
      'Watch and listen as the 3×3 pads illuminate, then repeat the exact sequence back. Each round adds one more step.',
    badgeHint: 'Pattern recall mastery',
  },
  {
    id: 'pulse-reflex',
    title: 'Pulse Reflex',
    subtitle: 'Best-of-3 millisecond reaction speed duel.',
    category: 'Arcade',
    difficulty: 'Casual',
    durationLabel: '3 Rounds · ms Precision',
    featured: false,
    instructions:
      'Hold steady while the pad glows amber, then tap the instant it turns emerald green. Average speed across 3 rounds determines your score.',
    badgeHint: 'Sub-300ms reflex specialist',
  },
];

export const GAME_CATEGORIES: GameCategory[] = [
  'All',
  'Quiz & Trivia',
  'Word & Puzzle',
  'Memory & Reflex',
  'Strategy & Multiplayer',
  'Arcade',
];

export function getGameTitle(gameId: GameId): string {
  return GAME_CATALOG.find((g) => g.id === gameId)?.title || gameId;
}

export function scoreTimestampMs(item: GameScoreItem): number {
  const raw = item.createdAt as
    | { toMillis?: () => number; seconds?: number }
    | number
    | string
    | undefined;
  if (!raw) return 0;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof raw === 'object') {
    if (typeof raw.toMillis === 'function') return raw.toMillis();
    if (typeof raw.seconds === 'number') return raw.seconds * 1000;
  }
  return 0;
}

export interface PlayerBadge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progressLabel: string;
}

export interface PlayerProgression {
  kp: number;
  level: number;
  levelTitle: string;
  currentLevelFloorKp: number;
  nextLevelKp: number;
  levelProgressPct: number;
  matchesPlayed: number;
  distinctGamesCount: number;
  bestScore: number;
  dailyMatches: number;
  weeklyMatches: number;
  badges: PlayerBadge[];
  recentHistory: GameScoreItem[];
}

const LEVEL_TIERS = [
  { level: 1, minKp: 0, title: 'Rookie' },
  { level: 2, minKp: 150, title: 'Challenger' },
  { level: 3, minKp: 400, title: 'Contender' },
  { level: 4, minKp: 800, title: 'Tactician' },
  { level: 5, minKp: 1400, title: 'Maestro' },
  { level: 6, minKp: 2200, title: 'Champion' },
  { level: 7, minKp: 3400, title: 'Grandmaster' },
];

export function computePlayerProgression(
  allScores: GameScoreItem[],
  userId: string | null
): PlayerProgression {
  const mine = allScores.filter((s) =>
    userId ? s.userId === userId : s.userId === 'guest'
  );
  const totalScore = mine.reduce((sum, s) => sum + s.score, 0);
  const kp = Math.round(totalScore / 10);
  const distinctGames = new Set(mine.map((s) => s.gameId));
  const bestScore = mine.reduce((max, s) => Math.max(max, s.score), 0);

  const now = Date.now();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  let dailyMatches = 0;
  let weeklyMatches = 0;
  mine.forEach((s) => {
    const ts = scoreTimestampMs(s);
    // Guest scores created locally might not have createdAt; treat as current session today
    const effectiveTs = ts || (s.id.startsWith('gscore_') ? now : 0);
    if (effectiveTs >= oneDayAgo) dailyMatches += 1;
    if (effectiveTs >= sevenDaysAgo) weeklyMatches += 1;
  });

  let currentTier = LEVEL_TIERS[0];
  let nextTier = LEVEL_TIERS[1];
  for (let i = 0; i < LEVEL_TIERS.length; i += 1) {
    if (kp >= LEVEL_TIERS[i].minKp) {
      currentTier = LEVEL_TIERS[i];
      nextTier = LEVEL_TIERS[i + 1] || {
        level: LEVEL_TIERS[i].level + 1,
        minKp: LEVEL_TIERS[i].minKp + 1500,
        title: 'Icon',
      };
    }
  }
  const span = Math.max(1, nextTier.minKp - currentTier.minKp);
  const levelProgressPct = Math.min(
    100,
    Math.max(4, Math.round(((kp - currentTier.minKp) / span) * 100))
  );

  const hasGame = (id: GameId) => distinctGames.has(id);
  const badges: PlayerBadge[] = [
    {
      id: 'first_match',
      title: 'First Match',
      description: 'Submit your first game score to the leaderboard.',
      earned: mine.length >= 1,
      progressLabel: `${Math.min(1, mine.length)}/1 match`,
    },
    {
      id: 'trivia_buff',
      title: 'Trivia Buff',
      description: 'Complete a Koraa Global Trivia round.',
      earned: hasGame('trivia-quiz'),
      progressLabel: hasGame('trivia-quiz') ? 'Unlocked' : 'Play Trivia',
    },
    {
      id: 'wordsmith',
      title: 'Wordsmith',
      description: 'Score 500+ points in Word Scramble Arena.',
      earned: mine.some((s) => s.gameId === 'word-puzzle' && s.score >= 500),
      progressLabel: mine.some((s) => s.gameId === 'word-puzzle' && s.score >= 500)
        ? 'Unlocked'
        : '500+ in Word',
    },
    {
      id: 'puzzle_solver',
      title: 'Number Tactician',
      description: 'Post a score in Number Merge 2048.',
      earned: hasGame('number-puzzle'),
      progressLabel: hasGame('number-puzzle') ? 'Unlocked' : 'Play 2048',
    },
    {
      id: 'strategist',
      title: 'Arena Strategist',
      description: 'Complete a Strategy Duel 3×3 match.',
      earned: hasGame('tic-tac-arena'),
      progressLabel: hasGame('tic-tac-arena') ? 'Unlocked' : 'Play Duel',
    },
    {
      id: 'all_rounder',
      title: 'All-Rounder',
      description: 'Record scores across 4 different Koraa games.',
      earned: distinctGames.size >= 4,
      progressLabel: `${Math.min(4, distinctGames.size)}/4 games`,
    },
    {
      id: 'high_scorer',
      title: '1,000+ Club',
      description: 'Reach 1,000+ points in a single match.',
      earned: bestScore >= 1000,
      progressLabel: `${bestScore.toLocaleString()}/1,000 pts`,
    },
  ];

  const recentHistory = [...mine]
    .sort((a, b) => scoreTimestampMs(b) - scoreTimestampMs(a))
    .slice(0, 10);

  return {
    kp,
    level: currentTier.level,
    levelTitle: currentTier.title,
    currentLevelFloorKp: currentTier.minKp,
    nextLevelKp: nextTier.minKp,
    levelProgressPct,
    matchesPlayed: mine.length,
    distinctGamesCount: distinctGames.size,
    bestScore,
    dailyMatches,
    weeklyMatches,
    badges,
    recentHistory,
  };
}

export const WINNING_LINES_3X3: [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function evaluateBoard3x3(board: string): {
  winnerMark: 'X' | 'O' | 'draw' | null;
  line: [number, number, number] | null;
} {
  for (const line of WINNING_LINES_3X3) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark !== '.' && mark === board[b] && mark === board[c]) {
      return { winnerMark: mark as 'X' | 'O', line };
    }
  }
  if (!board.includes('.')) {
    return { winnerMark: 'draw', line: null };
  }
  return { winnerMark: null, line: null };
}
