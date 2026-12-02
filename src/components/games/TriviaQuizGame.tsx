import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  HelpCircle,
  Play,
  RotateCcw,
  Share2,
  Trophy,
  XCircle,
} from 'lucide-react';

interface TriviaQuestion {
  id: string;
  topic: string;
  difficulty: 'standard' | 'pro';
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

const QUESTION_BANK: TriviaQuestion[] = [
  {
    id: 'q1',
    topic: 'Nigeria & Culture',
    difficulty: 'standard',
    question: 'Which Nigerian city is home to Africa’s largest film industry hub, Nollywood, and the Eko Atlantic coastline?',
    options: ['Abuja', 'Lagos', 'Port Harcourt', 'Kano'],
    correctIndex: 1,
    explanation: 'Lagos is Nigeria’s commercial, Afrobeats, tech, and Nollywood production hub.',
  },
  {
    id: 'q2',
    topic: 'Global Geography',
    difficulty: 'standard',
    question: 'Which river is widely recognized as the longest river in Africa?',
    options: ['River Niger', 'Congo River', 'Nile River', 'Zambezi River'],
    correctIndex: 2,
    explanation: 'The Nile flows roughly 6,650 km northward through eleven countries to the Mediterranean.',
  },
  {
    id: 'q3',
    topic: 'Music & Arts',
    difficulty: 'standard',
    question: 'Which Nigerian Afrobeats pioneer is celebrated as the creator of the "Afrobeat" fusion genre in the 1970s?',
    options: ['Fela Kuti', 'King Sunny Ade', 'Wizkid', 'Burna Boy'],
    correctIndex: 0,
    explanation: 'Fela Anikulapo Kuti fused jazz, highlife, funk, and traditional Yoruba percussion at the Afrika Shrine.',
  },
  {
    id: 'q4',
    topic: 'Tech & Innovation',
    difficulty: 'standard',
    question: 'What does "HTTPS" add on top of standard HTTP when browsing the web?',
    options: [
      'Faster video framerate',
      'Encrypted TLS security',
      'Offline browser storage',
      'Automatic ad blocking',
    ],
    correctIndex: 1,
    explanation: 'HTTPS uses Transport Layer Security (TLS) to encrypt data between browser and server.',
  },
  {
    id: 'q5',
    topic: 'Science',
    difficulty: 'standard',
    question: 'Which planet in our solar system has the highest number of confirmed moons?',
    options: ['Mars', 'Jupiter', 'Saturn', 'Neptune'],
    correctIndex: 2,
    explanation: 'Saturn leads with over 140 confirmed moons, including Titan and Enceladus.',
  },
  {
    id: 'q6',
    topic: 'Global Sports',
    difficulty: 'standard',
    question: 'How many players from ONE team are on the pitch during a standard FIFA football match?',
    options: ['9', '10', '11', '12'],
    correctIndex: 2,
    explanation: 'Each side fields 11 players including the goalkeeper.',
  },
  {
    id: 'q7',
    topic: 'Nigeria & Culture',
    difficulty: 'pro',
    question: 'Which Nigerian national landmark rock formation is pictured on the ₦100 note and stands near Abuja?',
    options: ['Olumo Rock', 'Zuma Rock', 'Idanre Hills', 'Aso Rock'],
    correctIndex: 1,
    explanation: 'Zuma Rock is a massive natural monolith immediately north of Abuja along the Kaduna road.',
  },
  {
    id: 'q8',
    topic: 'Global Finance',
    difficulty: 'standard',
    question: 'Which currency code officially represents the Ghanaian Cedi?',
    options: ['GHC', 'GHS', 'GHA', 'CED'],
    correctIndex: 1,
    explanation: 'Since 2007, the ISO 4217 currency code for the Ghanaian Cedi is GHS.',
  },
  {
    id: 'q9',
    topic: 'Tech & Innovation',
    difficulty: 'pro',
    question: 'In web engineering, what is the primary role of a CDN (Content Delivery Network)?',
    options: [
      'Compiling TypeScript files',
      'Serving cached assets from edge servers near users',
      'Replacing SQL databases',
      'Generating QR codes',
    ],
    correctIndex: 1,
    explanation: 'CDNs cache images, video, and scripts at global edge nodes to lower latency.',
  },
  {
    id: 'q10',
    topic: 'World Geography',
    difficulty: 'pro',
    question: 'Which African country has two official time-zone neighbours yet spans the world’s largest hot desert region?',
    options: ['Algeria', 'Rwanda', 'Botswana', 'Lesotho'],
    correctIndex: 0,
    explanation: 'Algeria is Africa’s largest country by land area, covering vast stretches of the Sahara.',
  },
  {
    id: 'q11',
    topic: 'Science',
    difficulty: 'pro',
    question: 'Which gas makes up approximately 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
    correctIndex: 2,
    explanation: 'Earth’s dry atmosphere is roughly 78% nitrogen, 21% oxygen, and 1% trace gases.',
  },
  {
    id: 'q12',
    topic: 'Music & Culture',
    difficulty: 'pro',
    question: 'Which Kenyan & East African language contributes the global word "Safari" (meaning journey)?',
    options: ['Amharic', 'Swahili', 'Yoruba', 'Zulu'],
    correctIndex: 1,
    explanation: '"Safari" comes from Swahili, originating from the Arabic "safar" for travel or journey.',
  },
  {
    id: 'q13',
    topic: 'Nigeria & Culture',
    difficulty: 'standard',
    question: 'What is the official capital city of Nigeria?',
    options: ['Lagos', 'Ibadan', 'Abuja', 'Enugu'],
    correctIndex: 2,
    explanation: 'Abuja became Nigeria’s federal capital in December 1991, centrally located in the FCT.',
  },
  {
    id: 'q14',
    topic: 'Tech & Innovation',
    difficulty: 'standard',
    question: 'Which file format is specifically designed for lossless compressed images with transparent backgrounds?',
    options: ['PNG', 'MP3', 'CSV', 'WAV'],
    correctIndex: 0,
    explanation: 'PNG (Portable Network Graphics) supports alpha-channel transparency without lossy artifacts.',
  },
];

interface TriviaQuizGameProps {
  saving: boolean;
  onSaveScore: (score: number) => Promise<void>;
  onShareResult: (summary: string) => Promise<void>;
}

const QUESTIONS_PER_ROUND = 8;

export const TriviaQuizGame: React.FC<TriviaQuizGameProps> = ({
  saving,
  onSaveScore,
  onShareResult,
}) => {
  const [difficulty, setDifficulty] = useState<'all' | 'pro'>('all');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [deck, setDeck] = useState<TriviaQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [scoreSaved, setScoreSaved] = useState(false);

  const currentQ = deck[index];

  const startQuiz = () => {
    const pool =
      difficulty === 'pro'
        ? [
            ...QUESTION_BANK.filter((q) => q.difficulty === 'pro'),
            ...QUESTION_BANK.filter((q) => q.difficulty === 'standard'),
          ]
        : [...QUESTION_BANK];
    const shuffled = pool
      .map((item) => ({ item, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map((x) => x.item)
      .slice(0, QUESTIONS_PER_ROUND);

    setDeck(shuffled);
    setIndex(0);
    setTimeLeft(15);
    setSelectedIdx(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setScoreSaved(false);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing' || selectedIdx !== null) return;
    if (timeLeft <= 0) {
      setSelectedIdx(-1);
      setStreak(0);
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, timeLeft, selectedIdx]);

  const handleChoose = (optIdx: number) => {
    if (!currentQ || selectedIdx !== null) return;
    setSelectedIdx(optIdx);
    if (optIdx === currentQ.correctIndex) {
      const nextStreak = streak + 1;
      const base = difficulty === 'pro' ? 140 : 110;
      const speedBonus = timeLeft * 6;
      const streakBonus = Math.min(nextStreak * 20, 100);
      setScore((s) => s + base + speedBonus + streakBonus);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (index + 1 >= deck.length) {
      setPhase('done');
      return;
    }
    setIndex((i) => i + 1);
    setSelectedIdx(null);
    setTimeLeft(15);
  };

  if (phase === 'idle') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Koraa Global Trivia</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              8 timed questions across African culture, tech, music, geography &amp; science.
            </p>
          </div>
          <div className="flex items-center gap-1.5 p-1 rounded-xl koraa-inset">
            <button
              type="button"
              onClick={() => setDifficulty('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                difficulty === 'all'
                  ? 'bg-emerald-700 text-white'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Standard Mix
            </button>
            <button
              type="button"
              onClick={() => setDifficulty('pro')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                difficulty === 'pro'
                  ? 'bg-amber-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Pro Challenge (+Pts)
            </button>
          </div>
        </div>

        <div className="koraa-inset rounded-2xl p-5 space-y-3 text-xs text-zinc-600 dark:text-zinc-300">
          <div className="font-semibold text-zinc-900 dark:text-zinc-100">How scoring works:</div>
          <ul className="space-y-1.5 list-disc pl-4">
            <li>15 seconds per question — faster picks earn +6 pts per second remaining.</li>
            <li>Consecutive correct answers build up to a +100 streak bonus.</li>
            <li>Pro Challenge prioritizes tougher trivia with higher base points.</li>
          </ul>
        </div>

        <button
          type="button"
          onClick={startQuiz}
          className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4" />
          <span>Start 8-Question Quiz</span>
        </button>
      </div>
    );
  }

  if (phase === 'done') {
    const accuracy = Math.round((correctCount / Math.max(1, deck.length)) * 100);
    return (
      <div className="space-y-5">
        <div className="koraa-inset rounded-2xl p-5 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Trivia Match Complete
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-1">
              {score.toLocaleString()} pts
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {correctCount}/{deck.length} correct ({accuracy}%) · Best Streak: {bestStreak} · +{Math.round(score / 10)} KP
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
                `Scored ${score.toLocaleString()} pts (${correctCount}/${deck.length} correct, ${bestStreak} streak) in Koraa Global Trivia! Think you can beat it?`
              )
            }
            className="min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={startQuiz}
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
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 font-semibold">
            Q{index + 1}/{deck.length} · {currentQ?.topic}
          </span>
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold font-mono-tabular">
              <Flame className="w-3.5 h-3.5" />
              {streak}x
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 font-mono-tabular">
          <span
            className={`inline-flex items-center gap-1 font-bold ${
              timeLeft <= 5 ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-700 dark:text-zinc-300'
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

      {currentQ && (
        <div className="space-y-3">
          <div className="koraa-inset rounded-2xl p-4 sm:p-5">
            <h3 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-zinc-50 leading-snug">
              {currentQ.question}
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {currentQ.options.map((opt, idx) => {
              const answered = selectedIdx !== null;
              const isSelected = selectedIdx === idx;
              const isCorrect = idx === currentQ.correctIndex;
              let btnStyle =
                'koraa-inset text-zinc-900 dark:text-zinc-100 hover:border-emerald-500';
              if (answered) {
                if (isCorrect) {
                  btnStyle =
                    'bg-emerald-600 text-white border-emerald-500';
                } else if (isSelected) {
                  btnStyle = 'bg-rose-600 text-white border-rose-500';
                } else {
                  btnStyle = 'koraa-inset text-zinc-400 opacity-65';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChoose(idx)}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm font-medium flex items-center justify-between gap-2 transition-colors ${btnStyle}`}
                >
                  <span>
                    <span className="font-mono-tabular font-bold mr-2 opacity-75">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </span>
                  {answered && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  {answered && isSelected && !isCorrect && (
                    <XCircle className="w-4 h-4 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedIdx !== null && (
            <div className="rounded-xl bg-zinc-100 dark:bg-white/[0.06] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {selectedIdx === -1 ? 'Time expired! ' : ''}
                {currentQ.explanation}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shrink-0"
              >
                {index + 1 >= deck.length ? 'View Results' : 'Next Question'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
