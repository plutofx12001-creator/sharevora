import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  RotateCcw,
  Share2,
  Swords,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { GameMatchItem, PublicProfile } from '../../types';
import { evaluateBoard3x3 } from '../../lib/gaming';

function pickBotMove(board: string, botLevel: 'casual' | 'smart'): number {
  const empty = board
    .split('')
    .map((ch, i) => (ch === '.' ? i : -1))
    .filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  if (botLevel === 'casual' && Math.random() < 0.45) {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // 1. Win if possible ('O')
  for (const idx of empty) {
    const test = board.slice(0, idx) + 'O' + board.slice(idx + 1);
    if (evaluateBoard3x3(test).winnerMark === 'O') return idx;
  }
  // 2. Block player win ('X')
  for (const idx of empty) {
    const test = board.slice(0, idx) + 'X' + board.slice(idx + 1);
    if (evaluateBoard3x3(test).winnerMark === 'X') return idx;
  }
  // 3. Take center if free
  if (board[4] === '.') return 4;
  // 4. Take corner
  const corners = [0, 2, 6, 8].filter((i) => board[i] === '.');
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[0];
}

interface StrategyDuelGameProps {
  currentUserId: string | null;
  playerName: string;
  profiles: PublicProfile[];
  matches: GameMatchItem[];
  saving: boolean;
  onRequireSignIn: () => void;
  onCreateMatch: (opponent: PublicProfile) => Promise<string | null>;
  onPlayMatchMove: (match: GameMatchItem, cellIndex: number) => Promise<void>;
  onDeleteMatch: (matchId: string) => Promise<void>;
  onSaveScore: (score: number) => Promise<void>;
  onShareResult: (summary: string) => Promise<void>;
}

export const StrategyDuelGame: React.FC<StrategyDuelGameProps> = ({
  currentUserId,
  playerName,
  profiles,
  matches,
  saving,
  onRequireSignIn,
  onCreateMatch,
  onPlayMatchMove,
  onDeleteMatch,
  onSaveScore,
  onShareResult,
}) => {
  const [arenaTab, setArenaTab] = useState<'live' | 'bot'>('live');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [opponentUid, setOpponentUid] = useState('');
  const [creatingMatch, setCreatingMatch] = useState(false);

  // Solo Bot state
  const [botLevel, setBotLevel] = useState<'casual' | 'smart'>('smart');
  const [botBoard, setBotBoard] = useState('.........');
  const [botWins, setBotWins] = useState(0);
  const [botDraws, setBotDraws] = useState(0);
  const [botScoreSaved, setBotScoreSaved] = useState(false);
  const [liveScoreSaved, setLiveScoreSaved] = useState<string | null>(null);

  const realOpponents = useMemo(
    () =>
      profiles.filter(
        (p) => !p.uid.startsWith('showcase_') && p.uid !== currentUserId
      ),
    [profiles, currentUserId]
  );

  const activeMatch =
    matches.find((m) => m.id === selectedMatchId) || matches[0] || null;

  const botEval = evaluateBoard3x3(botBoard);
  const botMatchDone = botEval.winnerMark !== null;
  const botComputedScore =
    botEval.winnerMark === 'X'
      ? botLevel === 'smart'
        ? 950 + botWins * 60
        : 650 + botWins * 40
      : botEval.winnerMark === 'draw'
      ? 420
      : 0;

  const handleBotTap = (cellIdx: number) => {
    if (botBoard[cellIdx] !== '.' || botMatchDone) return;
    const afterPlayer =
      botBoard.slice(0, cellIdx) + 'X' + botBoard.slice(cellIdx + 1);
    const ev = evaluateBoard3x3(afterPlayer);
    if (ev.winnerMark !== null) {
      setBotBoard(afterPlayer);
      if (ev.winnerMark === 'X') setBotWins((w) => w + 1);
      if (ev.winnerMark === 'draw') setBotDraws((d) => d + 1);
      return;
    }
    const botPick = pickBotMove(afterPlayer, botLevel);
    if (botPick === -1) {
      setBotBoard(afterPlayer);
      return;
    }
    const afterBot =
      afterPlayer.slice(0, botPick) + 'O' + afterPlayer.slice(botPick + 1);
    const ev2 = evaluateBoard3x3(afterBot);
    setBotBoard(afterBot);
    if (ev2.winnerMark === 'draw') setBotDraws((d) => d + 1);
  };

  const resetBotMatch = () => {
    setBotBoard('.........');
    setBotScoreSaved(false);
  };

  const handleCreateLiveChallenge = async () => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const target = realOpponents.find((p) => p.uid === opponentUid);
    if (!target) return;
    setCreatingMatch(true);
    try {
      const createdId = await onCreateMatch(target);
      if (createdId) {
        setSelectedMatchId(createdId);
        setOpponentUid('');
        setLiveScoreSaved(null);
      }
    } finally {
      setCreatingMatch(false);
    }
  };

  const renderCellMark = (ch: string) => {
    if (ch === 'X') return <span className="text-emerald-600 dark:text-emerald-400">X</span>;
    if (ch === 'O') return <span className="text-amber-500">O</span>;
    return null;
  };

  const activeEval = activeMatch ? evaluateBoard3x3(activeMatch.board) : null;
  const isMyTurn =
    Boolean(activeMatch && currentUserId && activeMatch.status === 'active' && activeMatch.turnUid === currentUserId);
  const didIWinLive =
    Boolean(activeMatch && currentUserId && activeMatch.winnerId === currentUserId);
  const isLiveDraw = Boolean(activeMatch && activeMatch.winnerId === 'draw');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Swords className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>Strategy Duel 3×3</span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Play real Firestore turn-based matches with Koraa members or practice vs the Strategy Bot.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl koraa-inset">
          <button
            type="button"
            onClick={() => setArenaTab('live')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              arenaTab === 'live'
                ? 'bg-emerald-700 text-white'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Live Friend Match</span>
          </button>
          <button
            type="button"
            onClick={() => setArenaTab('bot')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              arenaTab === 'bot'
                ? 'bg-amber-600 text-white'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Solo vs Bot</span>
          </button>
        </div>
      </div>

      {arenaTab === 'live' ? (
        <div className="space-y-4">
          {/* Challenge Launcher */}
          <div className="koraa-inset rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Start Live Turn-Based Match (Firestore Sync)
              </span>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                Real Players
              </span>
            </div>

            {!currentUserId ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                <span>Sign in with a verified account to challenge Koraa players live.</span>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="min-h-[38px] px-3.5 rounded-xl bg-emerald-700 text-white font-semibold"
                >
                  Sign In to Challenge
                </button>
              </div>
            ) : realOpponents.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No other registered users are online yet. Switch to Solo vs Bot to play immediately, or invite another Koraa member!
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Choose opponent"
                  value={opponentUid}
                  onChange={(e) => setOpponentUid(e.target.value)}
                  className="flex-1 min-h-[44px] rounded-xl koraa-surface px-3 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">Select a Koraa player to challenge...</option>
                  {realOpponents.map((op) => (
                    <option key={op.uid} value={op.uid}>
                      {op.displayName} (@{op.handle}) · {op.country}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!opponentUid || creatingMatch}
                  onClick={() => void handleCreateLiveChallenge()}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-xs font-semibold shrink-0"
                >
                  {creatingMatch ? 'Creating...' : 'Send Challenge'}
                </button>
              </div>
            )}
          </div>

          {/* Match Selector Strip */}
          {matches.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {matches.map((m) => {
                const oppName =
                  m.challengerId === currentUserId ? m.opponentName : m.challengerName;
                const myTurn = m.status === 'active' && m.turnUid === currentUserId;
                const selected = activeMatch?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedMatchId(m.id);
                      setLiveScoreSaved(null);
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border ${
                      selected
                        ? 'bg-zinc-950 text-white dark:bg-emerald-700 border-transparent'
                        : 'koraa-inset text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    vs {oppName}{' '}
                    {m.status === 'finished'
                      ? '· Done'
                      : myTurn
                      ? '· Your Turn'
                      : '· Waiting'}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Live Board */}
          {activeMatch ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs koraa-inset rounded-xl px-3.5 py-2.5">
                <div>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {activeMatch.challengerName} (X)
                  </span>{' '}
                  <span className="text-zinc-500">vs</span>{' '}
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {activeMatch.opponentName} (O)
                  </span>
                </div>
                <span
                  className={`font-semibold ${
                    activeMatch.status === 'finished'
                      ? didIWinLive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                      : isMyTurn
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-500'
                  }`}
                >
                  {activeMatch.status === 'finished'
                    ? isLiveDraw
                      ? 'Draw Match!'
                      : didIWinLive
                      ? 'You Won!'
                      : 'Opponent Won'
                    : isMyTurn
                    ? 'Your Turn — Tap a Cell'
                    : 'Waiting for opponent...'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 max-w-[270px] w-full mx-auto">
                {activeMatch.board.split('').map((cell, idx) => {
                  const inWinLine = activeEval?.line?.includes(idx);
                  const canTap = isMyTurn && cell === '.';
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!canTap}
                      onClick={() => void onPlayMatchMove(activeMatch, idx)}
                      aria-label={`Board cell ${idx + 1}`}
                      className={`aspect-square min-h-[76px] rounded-2xl border font-display text-3xl font-bold flex items-center justify-center transition-all ${
                        inWinLine
                          ? 'bg-emerald-500/15 border-emerald-500'
                          : canTap
                          ? 'koraa-surface hover:border-emerald-500 active:scale-95'
                          : 'koraa-inset'
                      }`}
                    >
                      {renderCellMark(cell)}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void onDeleteMatch(activeMatch.id)}
                  className="min-h-[40px] px-3 rounded-xl koraa-inset text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Close Match</span>
                </button>

                {activeMatch.status === 'finished' && (didIWinLive || isLiveDraw) && (
                  <div className="flex items-center gap-2">
                    {liveScoreSaved !== activeMatch.id ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          await onSaveScore(didIWinLive ? 950 : 450);
                          setLiveScoreSaved(activeMatch.id);
                        }}
                        className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                      >
                        {saving ? 'Saving...' : `Save ${didIWinLive ? 950 : 450} pts`}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        Saved!
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void onShareResult(
                          `${didIWinLive ? 'Won' : 'Drew'} a live Strategy Duel 3×3 match on Koraa against ${
                            activeMatch.challengerId === currentUserId
                              ? activeMatch.opponentName
                              : activeMatch.challengerName
                          }!`
                        )
                      }
                      className="min-h-[42px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="koraa-inset rounded-2xl p-5 text-center space-y-2">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No active live friend duels yet. Pick a Koraa player above to send a turn-based challenge, or play the Strategy Bot right now!
              </p>
              <button
                type="button"
                onClick={() => setArenaTab('bot')}
                className="min-h-[40px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                Practice vs Strategy Bot
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 p-1 rounded-xl koraa-inset">
              <button
                type="button"
                onClick={() => {
                  setBotLevel('casual');
                  resetBotMatch();
                }}
                className={`min-h-[34px] px-2.5 rounded-lg font-semibold ${
                  botLevel === 'casual'
                    ? 'bg-emerald-700 text-white'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Casual Bot
              </button>
              <button
                type="button"
                onClick={() => {
                  setBotLevel('smart');
                  resetBotMatch();
                }}
                className={`min-h-[34px] px-2.5 rounded-lg font-semibold ${
                  botLevel === 'smart'
                    ? 'bg-amber-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Master Bot
              </button>
            </div>

            <div className="font-mono-tabular text-zinc-500">
              Solo Practice ({playerName} = X) · Wins: {botWins} · Draws: {botDraws}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 max-w-[270px] w-full mx-auto">
            {botBoard.split('').map((cell, idx) => {
              const inWinLine = botEval.line?.includes(idx);
              const canTap = cell === '.' && !botMatchDone;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canTap}
                  onClick={() => handleBotTap(idx)}
                  aria-label={`Practice board cell ${idx + 1}`}
                  className={`aspect-square min-h-[76px] rounded-2xl border font-display text-3xl font-bold flex items-center justify-center transition-all ${
                    inWinLine
                      ? 'bg-emerald-500/15 border-emerald-500'
                      : canTap
                      ? 'koraa-surface hover:border-emerald-500 active:scale-95'
                      : 'koraa-inset'
                  }`}
                >
                  {renderCellMark(cell)}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              {!botMatchDone ? (
                <span>Your move (X) against {botLevel === 'smart' ? 'Master' : 'Casual'} Bot</span>
              ) : botEval.winnerMark === 'X' ? (
                <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                  <Trophy className="w-4 h-4" />
                  Victory! {botComputedScore} pts earned
                </span>
              ) : botEval.winnerMark === 'draw' ? (
                <span className="text-amber-600 dark:text-amber-400">
                  Draw match! {botComputedScore} pts earned
                </span>
              ) : (
                <span className="text-rose-600 dark:text-rose-400">
                  Bot won this round — rematch to claim points!
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {botMatchDone && botComputedScore > 0 && !botScoreSaved && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    await onSaveScore(botComputedScore);
                    setBotScoreSaved(true);
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : `Save ${botComputedScore} pts`}
                </button>
              )}
              {botScoreSaved && (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Saved!
                </span>
              )}
              {botMatchDone && botComputedScore > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void onShareResult(
                      `Scored ${botComputedScore} pts vs Koraa ${
                        botLevel === 'smart' ? 'Master' : 'Casual'
                      } Strategy Bot in Strategy Duel 3×3!`
                    )
                  }
                  className="min-h-[42px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              )}
              <button
                type="button"
                onClick={resetBotMatch}
                className="min-h-[42px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New Round</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
