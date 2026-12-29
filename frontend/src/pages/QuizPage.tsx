import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Dices,
  Flame,
  Gem,
  Heart,
  HelpCircle,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useActiveLearningTimer } from '../hooks/useActiveLearningTimer';
import { playSesaSound } from '../services/sound';
import { DiamondCelebration } from '../components/DiamondCelebration';
import { LevelCompleteModal } from '../components/LevelCompleteModal';
import { SesaMascot } from '../components/SesaMascot';
import { QuizData, QuizQuestion } from '../types';

interface AnswerFeedback {
  isCorrect: boolean;
  correctAnswer: string;
  feedback: string;
  explanation: string;
  consecutiveCorrect: number;
  diamondsEarned: number;
  xpEarned?: number;
  hearts?: number;
  milestoneReached: 'STREAK_5' | 'STREAK_10' | null;
  totalDiamonds: number;
}

interface FinalQuizResult {
  passed: boolean;
  starsEarned?: number;
  scorePercent: number;
  accuracyPercent: number;
  correctCount: number;
  totalQuestions: number;
  rewards: {
    streakDiamonds: number;
    lessonDiamonds: number;
    xpEarned?: number;
    leveledUp?: boolean;
    level?: number;
    dailyGoalDiamonds: number;
    goalJustCompleted: boolean;
    newlyEarnedAchievements: Array<{ code: string; title: string; diamondReward: number }>;
    totalDiamonds: number;
    currentStreakDays: number;
  };
}

function ShapeGraphic({ svg }: { svg: string }) {
  if (svg === 'triangle') {
    return (
      <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
        <polygon points="32,8 56,54 8,54" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
    );
  }
  if (svg === 'square') {
    return (
      <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
        <rect x="12" y="12" width="40" height="40" rx="6" fill="#34D399" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
    );
  }
  if (svg === 'pentagon') {
    return (
      <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
        <polygon points="32,6 57,24 47,54 17,54 7,24" fill="#8B5CF6" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
    );
  }
  return (
    <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="22" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2.5" />
    </svg>
  );
}

export const QuizPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [attemptId, setAttemptId] = useState<string>('');
  const [mode, setMode] = useState<'PRACTICE' | 'CHALLENGE'>('PRACTICE');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answerValue, setAnswerValue] = useState<unknown>('');
  const [orderingItems, setOrderingItems] = useState<string[]>([]);
  const [matchPairs, setMatchPairs] = useState<Record<string, string>>({});
  const [showHint, setShowHint] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [finalResult, setFinalResult] = useState<FinalQuizResult | null>(null);
  const [showLevelPopup, setShowLevelPopup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const soundEnabled = user?.profile?.soundEnabled ?? true;

  useActiveLearningTimer({
    enabled: Boolean(quiz && !finalResult),
    lessonId: quiz?.lessonId,
  });

  const loadQuiz = (forceFresh = searchParams.get('dynamic') === '1') => {
    if (!id) return;
    setLoading(true);
    setFinalResult(null);
    setShowLevelPopup(false);
    setFeedback(null);
    setAnswerValue('');
    setMatchPairs({});
    setShowHint(false);

    const qs = forceFresh ? '?dynamic=1' : '';
    api
      .get<{ quiz: QuizData; attemptId: string; answeredQuestionIds: string[] }>(`/quizzes/${id}${qs}`)
      .then((res) => {
        setQuiz(res.quiz);
        setAttemptId(res.attemptId);
        const firstUnanswered = res.quiz.questions.findIndex(
          (q) => !res.answeredQuestionIds.includes(q.id)
        );
        const idx = firstUnanswered > 0 ? firstUnanswered : 0;
        setCurrentIdx(idx);
        const q = res.quiz.questions[idx];
        if (q?.type === 'ORDERING' && Array.isArray(q.options)) {
          setOrderingItems(q.options as string[]);
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load quiz.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadQuiz(searchParams.get('dynamic') === '1');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleGenerateDynamicSet = () => {
    setSearchParams({ dynamic: '1' });
    loadQuiz(true);
  };

  const currentQuestion: QuizQuestion | undefined = quiz?.questions[currentIdx];

  useEffect(() => {
    if (currentQuestion?.type === 'ORDERING' && Array.isArray(currentQuestion.options)) {
      setOrderingItems(currentQuestion.options as string[]);
    }
  }, [currentQuestion?.id]);

  const resetInputsForQuestion = () => {
    setAnswerValue('');
    setMatchPairs({});
    setShowHint(false);
    setFeedback(null);
  };

  const moveOrderItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= orderingItems.length) return;
    const copy = [...orderingItems];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setOrderingItems(copy);
  };

  const handleCheckAnswer = async () => {
    if (!quiz || !currentQuestion) return;
    setChecking(true);
    setError('');

    const payloadAnswer =
      currentQuestion.type === 'MATCH_FOLLOWING'
        ? matchPairs
        : currentQuestion.type === 'ORDERING'
        ? orderingItems
        : answerValue;

    try {
      const res = await api.post<AnswerFeedback & { attemptId: string }>(
        `/quizzes/${quiz.id}/answer`,
        {
          attemptId,
          questionId: currentQuestion.id,
          answer: payloadAnswer,
          mode,
        }
      );
      setAttemptId(res.attemptId);
      setFeedback(res);

      if (res.diamondsEarned > 0) {
        playSesaSound('diamond', soundEnabled);
      } else if (res.isCorrect) {
        playSesaSound('correct', soundEnabled);
      } else {
        playSesaSound('wrong', soundEnabled);
      }

      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not check your answer.');
    } finally {
      setChecking(false);
    }
  };

  const handleNextOrFinish = async () => {
    if (!quiz) return;
    if (currentIdx < quiz.questions.length - 1) {
      setCurrentIdx((i) => i + 1);
      resetInputsForQuestion();
      return;
    }

    setChecking(true);
    try {
      const res = await api.post<FinalQuizResult>(`/quizzes/${quiz.id}/submit`, {
        attemptId,
      });
      setFinalResult(res);
      if (res.passed) {
        setShowLevelPopup(true);
      }
      playSesaSound('levelUp', soundEnabled);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not finish quiz.');
    } finally {
      setChecking(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Entering Quiz Arena...</div>;
  }

  if (error && !quiz) {
    return (
      <div className="max-w-lg mx-auto sesa-card p-6 text-center space-y-4">
        <p className="font-black text-rose-300">{error}</p>
        <button
          onClick={() => navigate('/subjects')}
          className="btn-chunky px-6 py-3 bg-cyan-500 text-slate-950 shadow-chunky-blue"
        >
          Back to Subjects
        </button>
      </div>
    );
  }

  if (!quiz) return null;

  if (finalResult) {
    const totalBonus =
      finalResult.rewards.streakDiamonds +
      finalResult.rewards.lessonDiamonds +
      finalResult.rewards.dailyGoalDiamonds;
    const stars = finalResult.starsEarned ?? (finalResult.passed ? 2 : 0);

    return (
      <div className="max-w-xl mx-auto space-y-6 animate-pop-in">
        <LevelCompleteModal
          open={showLevelPopup}
          title={quiz.lessonTitle || quiz.title}
          subtitle={`${quiz.subjectName} • ${quiz.gradeName}`}
          congratsMessage="Congratulations! Level Complete!"
          diamondsEarned={totalBonus}
          xpEarned={finalResult.rewards.xpEarned || 0}
          starsEarned={stars}
          scoreLabel={`${finalResult.correctCount}/${finalResult.totalQuestions}`}
          accuracyPercent={finalResult.accuracyPercent}
          leveledUp={finalResult.rewards.leveledUp}
          newLevel={finalResult.rewards.level}
          onClose={() => setShowLevelPopup(false)}
        />
        <div className="sesa-card border-violet-500/40 shadow-neon-purple p-6 sm:p-8 text-center space-y-5">
          <div className="flex justify-center">
            <SesaMascot
              size={104}
              mood={finalResult.passed ? 'congratulations' : 'encouraging'}
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-center gap-1 mb-1">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-8 h-8 ${
                    s <= stars ? 'text-amber-300 fill-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]' : 'text-white/15'
                  }`}
                />
              ))}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black ${
                finalResult.passed
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                  : 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>
                {finalResult.passed
                  ? 'Fantastic! You completed this adventure!'
                  : 'Good try! Practice makes progress!'}
              </span>
            </span>
            <h1 className="text-3xl font-black text-white">{quiz.title}</h1>
            <p className="text-sm font-bold text-slate-400">
              {quiz.subjectName} • {quiz.gradeName}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35">
              <p className="text-xs font-black text-emerald-300 uppercase">Score</p>
              <p className="text-2xl font-black text-white">
                {finalResult.correctCount}/{finalResult.totalQuestions}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-cyan-500/15 border border-cyan-400/35">
              <p className="text-xs font-black text-cyan-300 uppercase">Accuracy</p>
              <p className="text-2xl font-black text-white">{finalResult.accuracyPercent}%</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-violet-500/15 border border-violet-400/35">
              <p className="text-xs font-black text-violet-300 uppercase">Rewards</p>
              <p className="text-xl font-black text-white">
                +{totalBonus} 💎 {finalResult.rewards.xpEarned ? `• +${finalResult.rewards.xpEarned} XP` : ''}
              </p>
            </div>
          </div>

          {finalResult.rewards.leveledUp && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white font-black text-sm shadow-neon-purple">
              🎉 LEVEL UP! You reached Level {finalResult.rewards.level}!
            </div>
          )}

          {totalBonus > 0 && (
            <DiamondCelebration
              amount={totalBonus}
              title="Adventure Rewards Earned!"
              subtitle={`New Balance: ${finalResult.rewards.totalDiamonds} diamonds`}
            />
          )}

          {finalResult.rewards.newlyEarnedAchievements.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/40 text-left space-y-2">
              <p className="text-xs font-black text-amber-300 uppercase">New Achievements Unlocked!</p>
              {finalResult.rewards.newlyEarnedAchievements.map((ach) => (
                <div key={ach.code} className="flex justify-between font-bold text-sm text-white">
                  <span>🏅 {ach.title}</span>
                  <span className="text-cyan-300">+{ach.diamondReward} 💎</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={() => navigate('/learn')}
              className="btn-chunky flex-1 py-3.5 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple"
            >
              Continue Learning Path
            </button>
            <button
              onClick={handleGenerateDynamicSet}
              className="btn-chunky py-3.5 px-5 bg-amber-400 text-slate-950 shadow-chunky-yellow hover:brightness-110"
            >
              <Dices className="w-4 h-4" />
              <span>Play Fresh Dynamic Set</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const isAnswerProvided =
    currentQuestion.type === 'MATCH_FOLLOWING'
      ? (() => {
          const opts = currentQuestion.options as { leftItems?: string[] } | null;
          const leftCount = opts?.leftItems?.length || 0;
          return leftCount > 0 && Object.keys(matchPairs).length === leftCount;
        })()
      : currentQuestion.type === 'ORDERING'
      ? orderingItems.length > 0
      : String(answerValue).trim().length > 0;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowExitConfirm(true)}
          className="inline-flex items-center gap-1 text-sm font-black text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Exit</span>
        </button>

        <div className="flex-1 h-3.5 bg-[#13182E] border border-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 rounded-full transition-all duration-300"
            style={{ width: `${((currentIdx + (feedback ? 1 : 0)) / quiz.questions.length) * 100}%` }}
          />
        </div>

        <span className="text-xs font-black text-cyan-300 shrink-0">
          {currentIdx + 1} / {quiz.questions.length}
        </span>
      </div>

      {/* Mode Switcher + Combo Streak */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#13182E] rounded-2xl border border-white/10 px-3.5 py-2 text-xs font-extrabold">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('PRACTICE')}
            className={`px-3 py-1 rounded-xl inline-flex items-center gap-1 transition ${
              mode === 'PRACTICE' ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300' : 'text-slate-400'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Practice (Safe)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('CHALLENGE')}
            className={`px-3 py-1 rounded-xl inline-flex items-center gap-1 transition ${
              mode === 'CHALLENGE' ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300' : 'text-slate-400'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Challenge</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {quiz.isDynamic && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-black">
              <Zap className="w-3 h-3" /> Dynamic
            </span>
          )}
          <button
            type="button"
            onClick={handleGenerateDynamicSet}
            className="px-2.5 py-1 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-200 text-[11px] font-black inline-flex items-center gap-1 transition"
            title="Generate brand new random questions"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>New Questions</span>
          </button>
          <span className="text-amber-300 font-black">
            🔥 {feedback ? feedback.consecutiveCorrect : user?.profile?.consecutiveCorrect ?? 0} Combo
          </span>
          <span className="text-rose-300 font-black">{user?.profile?.hearts ?? 5} ❤️</span>
        </div>
      </div>

      {feedback && feedback.diamondsEarned > 0 && (
        <DiamondCelebration
          amount={feedback.diamondsEarned}
          title={
            feedback.milestoneReached === 'STREAK_10'
              ? '10 Correct Answers in a Row!'
              : '5 Correct Answers in a Row!'
          }
          subtitle={`Total: ${feedback.totalDiamonds} diamonds`}
        />
      )}

      {error && (
        <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-sm font-bold">
          {error}
        </div>
      )}

      <div className="sesa-card border-violet-500/35 shadow-neon-purple p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <span
            className="px-3 py-1 rounded-full text-xs font-black text-white"
            style={{ backgroundColor: quiz.subjectColor }}
          >
            {quiz.subjectName} • {currentQuestion.type.replace(/_/g, ' ')}
          </span>

          {currentQuestion.hint && !feedback && (
            <button
              type="button"
              onClick={() => setShowHint(!showHint)}
              className="inline-flex items-center gap-1 text-xs font-black text-amber-300 hover:underline"
            >
              <HelpCircle className="w-4 h-4" />
              <span>{showHint ? 'Hide Hint' : 'Ask Buddy for Hint'}</span>
            </button>
          )}
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-white leading-snug">
          {currentQuestion.prompt}
        </h2>

        {showHint && currentQuestion.hint && (
          <div className="p-3.5 rounded-2xl bg-amber-400/10 border border-amber-400/40 text-sm font-bold text-amber-200">
            💡 Hint: {currentQuestion.hint}
          </div>
        )}

        {/* 1. MULTIPLE_CHOICE */}
        {currentQuestion.type === 'MULTIPLE_CHOICE' && Array.isArray(currentQuestion.options) && (
          <div className="grid grid-cols-1 gap-3">
            {(currentQuestion.options as string[]).map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const selected = answerValue === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => setAnswerValue(opt)}
                  className={`p-4 rounded-2xl border-2 text-left font-extrabold flex items-center gap-3.5 transition ${
                    selected
                      ? 'border-cyan-400 bg-violet-600/30 text-white shadow-neon-cyan'
                      : 'border-white/10 bg-[#0B0E1A]/70 hover:border-violet-400/60 text-slate-200'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-black shrink-0 ${
                      selected ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {letter}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 2. TRUE_FALSE */}
        {currentQuestion.type === 'TRUE_FALSE' && (
          <div className="grid grid-cols-2 gap-4">
            {['True', 'False'].map((choice) => {
              const val = choice.toLowerCase();
              const selected = answerValue === val;
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => setAnswerValue(val)}
                  className={`p-5 rounded-2xl border-2 font-black text-lg transition ${
                    selected
                      ? 'border-cyan-400 bg-violet-600/30 text-cyan-200 shadow-neon-cyan'
                      : 'border-white/10 bg-[#0B0E1A]/70 hover:border-violet-400/60 text-slate-200'
                  }`}
                >
                  {choice}
                </button>
              );
            })}
          </div>
        )}

        {/* 3, 4, 5. NUMERIC / FILL_IN_THE_BLANK / BASIC_TYPING */}
        {(currentQuestion.type === 'NUMERIC' ||
          currentQuestion.type === 'FILL_IN_THE_BLANK' ||
          currentQuestion.type === 'BASIC_TYPING') && (
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase mb-1.5">
              {currentQuestion.type === 'NUMERIC' ? 'Enter Number' : 'Type Your Answer'}
            </label>
            <input
              type={currentQuestion.type === 'NUMERIC' ? 'number' : 'text'}
              disabled={Boolean(feedback)}
              value={String(answerValue)}
              onChange={(e) => setAnswerValue(e.target.value)}
              placeholder={
                currentQuestion.type === 'NUMERIC' ? 'Type a number...' : 'Type your answer here...'
              }
              className="sesa-input text-lg"
            />
          </div>
        )}

        {/* 6. MATCH_FOLLOWING */}
        {currentQuestion.type === 'MATCH_FOLLOWING' &&
          (() => {
            const opts = currentQuestion.options as { leftItems?: string[]; rightItems?: string[] } | null;
            const leftItems = opts?.leftItems || [];
            const rightItems = opts?.rightItems || [];
            return (
              <div className="space-y-3">
                {leftItems.map((left) => (
                  <div
                    key={left}
                    className="p-3.5 rounded-2xl bg-[#0B0E1A]/80 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <span className="font-black text-white">{left}</span>
                    <select
                      disabled={Boolean(feedback)}
                      value={matchPairs[left] || ''}
                      onChange={(e) =>
                        setMatchPairs((prev) => ({ ...prev, [left]: e.target.value }))
                      }
                      className="px-3.5 py-2 rounded-xl border border-white/20 bg-[#13182E] font-extrabold text-sm text-white focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="">Select match...</option>
                      {rightItems.map((right) => (
                        <option key={right} value={right}>
                          {right}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            );
          })()}

        {/* 7. ORDERING */}
        {currentQuestion.type === 'ORDERING' && (
          <div className="space-y-2.5">
            <p className="text-xs font-extrabold text-slate-400">
              Use arrows to arrange items in the right order:
            </p>
            {orderingItems.map((item, idx) => (
              <div
                key={item}
                className="p-3.5 rounded-2xl bg-[#0B0E1A]/80 border border-white/10 flex items-center justify-between gap-3"
              >
                <span className="font-black text-sm text-white">
                  {idx + 1}. {item}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={Boolean(feedback) || idx === 0}
                    onClick={() => moveOrderItem(idx, -1)}
                    className="p-1.5 rounded-xl bg-white/10 border border-white/15 text-white disabled:opacity-30"
                    aria-label={`Move ${item} up`}
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(feedback) || idx === orderingItems.length - 1}
                    onClick={() => moveOrderItem(idx, 1)}
                    className="p-1.5 rounded-xl bg-white/10 border border-white/15 text-white disabled:opacity-30"
                    aria-label={`Move ${item} down`}
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 8. DRAG_DROP */}
        {currentQuestion.type === 'DRAG_DROP' && Array.isArray(currentQuestion.options) && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (feedback) return;
                const val = e.dataTransfer.getData('text/plain');
                if (val) setAnswerValue(val);
              }}
              className="p-4 rounded-2xl border-2 border-dashed border-cyan-400/60 bg-cyan-500/10 text-center font-black text-sm text-cyan-200"
            >
              {answerValue ? `Selected Tile: ${String(answerValue)}` : 'Drag a tile here or tap a tile below'}
            </div>
            <div className="flex flex-wrap gap-2.5">
              {(currentQuestion.options as string[]).map((tile) => (
                <button
                  key={tile}
                  type="button"
                  draggable={!feedback}
                  disabled={Boolean(feedback)}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', tile)}
                  onClick={() => setAnswerValue(tile)}
                  className={`px-5 py-3 rounded-2xl border-2 font-black text-sm transition ${
                    answerValue === tile
                      ? 'bg-cyan-400 border-white text-slate-950'
                      : 'bg-[#0B0E1A] border-white/15 text-white hover:border-cyan-400'
                  }`}
                >
                  {tile}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 9. IMAGE_CHOICE */}
        {currentQuestion.type === 'IMAGE_CHOICE' && Array.isArray(currentQuestion.options) && (
          <div className="grid grid-cols-2 gap-3.5">
            {(currentQuestion.options as Array<{ id: string; label: string; svg: string }>).map(
              (opt) => {
                const selected = answerValue === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => setAnswerValue(opt.id)}
                    className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition ${
                      selected
                        ? 'border-cyan-400 bg-violet-600/25 shadow-neon-cyan'
                        : 'border-white/10 hover:border-white/30 bg-[#0B0E1A]/70'
                    }`}
                  >
                    <ShapeGraphic svg={opt.svg} />
                    <span className="font-black text-sm text-white">{opt.label}</span>
                  </button>
                );
              }
            )}
          </div>
        )}

        {/* Instant Arcade Feedback */}
        {feedback && (
          <div
            className={`rounded-2xl p-5 border-2 space-y-3 animate-pop-in ${
              feedback.isCorrect
                ? 'bg-emerald-500/15 border-emerald-400 text-emerald-100'
                : 'bg-rose-500/15 border-rose-400 text-rose-100'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <SesaMascot
                  size={52}
                  mood={feedback.isCorrect ? 'celebrating' : 'encouraging'}
                />
                <div>
                  <div className="flex items-center gap-1.5 font-black text-base">
                    {feedback.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-300 shrink-0" />
                    )}
                    <span>
                      {feedback.isCorrect ? 'Awesome! You got it right!' : feedback.feedback}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold opacity-85">
                    {feedback.isCorrect
                      ? `+${feedback.xpEarned || 10} XP earned!`
                      : "Oops! Let's learn this together."}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0B0E1A] border border-white/15 text-xs font-black shrink-0 text-amber-300">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                {feedback.consecutiveCorrect}
              </span>
            </div>

            <div className="text-sm font-semibold leading-relaxed whitespace-pre-line bg-[#0B0E1A]/80 border border-white/10 rounded-xl p-3 text-slate-200">
              {feedback.explanation}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-400">
            <Gem className="w-4 h-4 text-cyan-300" />
            <span>5 streak = +10 💎 • 10 streak = +20 💎</span>
          </div>

          {!feedback ? (
            <button
              type="button"
              disabled={!isAnswerProvided || checking}
              onClick={handleCheckAnswer}
              className="btn-chunky px-6 py-3 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple"
            >
              <Sparkles className="w-4 h-4" />
              <span>{checking ? 'Checking...' : 'Check Answer'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={checking}
              onClick={handleNextOrFinish}
              className="btn-chunky px-6 py-3 bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-chunky-green"
            >
              <span>
                {currentIdx < quiz.questions.length - 1 ? 'Next Question' : 'See Quiz Results'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="sesa-card border-violet-500/40 max-w-sm w-full p-6 text-center space-y-4 animate-pop-in">
            <div className="flex justify-center">
              <SesaMascot size={70} mood="thinking" />
            </div>
            <h3 className="text-xl font-black text-white">Leave this Quiz?</h3>
            <p className="text-sm font-semibold text-slate-400">
              Your answered questions are saved in your active attempt so you can continue anytime.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="btn-chunky flex-1 py-2.5 bg-violet-600 text-white shadow-chunky-purple text-sm"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={() => navigate(`/lessons/${quiz.lessonId}`)}
                className="btn-chunky flex-1 py-2.5 bg-white/10 text-slate-200 text-sm"
              >
                Exit Quiz
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
