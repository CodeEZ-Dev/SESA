import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Lightbulb,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { api, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useActiveLearningTimer } from '../hooks/useActiveLearningTimer';
import { playSesaSound } from '../services/sound';
import { DiamondCelebration } from '../components/DiamondCelebration';
import { LevelCompleteModal } from '../components/LevelCompleteModal';
import { SesaMascot } from '../components/SesaMascot';
import { AssistantWidget } from '../components/AssistantWidget';
import { LessonDetail } from '../types';

export const LessonPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completing, setCompleting] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);
  const [goalDiamondNotice, setGoalDiamondNotice] = useState(0);
  const [completedReward, setCompletedReward] = useState<{
    lessonDiamonds: number;
    xpEarned?: number;
    totalDiamonds: number;
  } | null>(null);
  const [showLevelPopup, setShowLevelPopup] = useState(false);

  useActiveLearningTimer({
    enabled: Boolean(lesson && !error),
    lessonId: lesson?.id,
    onGoalCompleted: (diamonds) => {
      if (diamonds > 0) setGoalDiamondNotice(diamonds);
      refreshUser();
    },
  });

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .get<{ lesson: LessonDetail }>(`/lessons/${id}`)
      .then(async (res) => {
        setLesson(res.lesson);
        await api.post(`/lessons/${id}/start`).catch(() => {});
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load lesson.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const handleCompleteOnly = async () => {
    if (!lesson) return;
    setCompleting(true);
    try {
      const res = await api.post<{
        rewards: { lessonDiamonds: number; dailyGoalDiamonds: number; xpEarned?: number; totalDiamonds: number };
      }>(`/lessons/${lesson.id}/complete`);
      playSesaSound('levelUp', user?.profile?.soundEnabled ?? true);
      setCompletedReward({
        lessonDiamonds: res.rewards.lessonDiamonds + res.rewards.dailyGoalDiamonds,
        xpEarned: res.rewards.xpEarned,
        totalDiamonds: res.rewards.totalDiamonds,
      });
      setShowLevelPopup(true);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not complete lesson.');
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading Adventure Deck...</div>;
  }

  if (error || !lesson) {
    return (
      <div className="max-w-lg mx-auto sesa-card p-6 text-center space-y-4">
        <p className="font-black text-rose-300">{error || 'Lesson not found.'}</p>
        <button
          onClick={() => navigate('/subjects')}
          className="btn-chunky px-6 py-3 bg-cyan-500 text-slate-950 shadow-chunky-blue"
        >
          View Subjects
        </button>
      </div>
    );
  }

  const cards =
    lesson.contentCards.length > 0
      ? lesson.contentCards
      : [{ title: lesson.title, body: lesson.description }];
  const currentCard = cards[cardIndex];
  const isLastCard = cardIndex === cards.length - 1;
  const isLanguageSubject = ['Tamil', 'Hindi', 'English'].includes(lesson.unit.subject.name);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => navigate(`/learn?subjectId=${lesson.unit.subject.id}`)}
          className="inline-flex items-center gap-1.5 text-sm font-black text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {lesson.unit.subject.name} World</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAssistant(true)}
            className="px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-black inline-flex items-center gap-1"
          >
            <Bot className="w-3.5 h-3.5 text-cyan-300" />
            <span>Ask Buddy</span>
          </button>
          <span className="text-xs font-black text-slate-400">
            {cardIndex + 1} / {cards.length}
          </span>
        </div>
      </div>

      {/* Neon Progress Bar */}
      <div className="h-3.5 bg-[#13182E] border border-white/10 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 rounded-full transition-all duration-300"
          style={{ width: `${((cardIndex + 1) / cards.length) * 100}%` }}
        />
      </div>

      {goalDiamondNotice > 0 && (
        <DiamondCelebration
          amount={goalDiamondNotice}
          title="Daily Learning Goal Complete!"
          onClose={() => setGoalDiamondNotice(0)}
        />
      )}

      {completedReward && (
        <>
          <LevelCompleteModal
            open={showLevelPopup}
            title={lesson.title}
            subtitle={`${lesson.unit.subject.name} • ${lesson.unit.grade.name}`}
            congratsMessage="Congratulations! Lesson Level Complete!"
            diamondsEarned={completedReward.lessonDiamonds}
            xpEarned={completedReward.xpEarned || 30}
            starsEarned={3}
            onClose={() => setShowLevelPopup(false)}
          />
          <DiamondCelebration
            amount={completedReward.lessonDiamonds}
            title="Fantastic! You completed this adventure!"
            subtitle={`+${completedReward.xpEarned || 30} XP • Total: ${completedReward.totalDiamonds} 💎`}
          />
        </>
      )}

      <div className="sesa-card border-violet-500/30 shadow-neon-purple p-6 sm:p-8 space-y-5 animate-pop-in">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="inline-block px-3 py-1 rounded-full text-xs font-black text-white mb-2"
              style={{ backgroundColor: lesson.unit.subject.color }}
            >
              {lesson.unit.grade.name} • {lesson.chapterName}
            </span>
            <h1 className="text-2xl font-black text-white">{currentCard.title}</h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isLanguageSubject && (
              <button
                type="button"
                onClick={() => speakText(`${currentCard.title}. ${currentCard.body}`)}
                className="p-2.5 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 hover:brightness-125"
                title="Listen aloud"
                aria-label="Listen aloud"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            )}
            <BookOpen className="w-8 h-8 text-violet-400" />
          </div>
        </div>

        <p className="text-base sm:text-lg font-semibold text-slate-200 leading-relaxed whitespace-pre-line">
          {currentCard.body}
        </p>

        {currentCard.visualType === 'number-line' && (
          <div className="p-4 rounded-2xl bg-[#0B0E1A]/90 border border-violet-400/35">
            <p className="text-xs font-black text-cyan-300 uppercase mb-2">Interactive Number Line</p>
            <div className="flex items-center justify-between text-xs font-black text-white relative pt-4">
              <div className="absolute top-6 inset-x-3 h-1 bg-gradient-to-r from-violet-500 to-cyan-400 rounded-full" />
              {[0, 100, 200, 300, 400, 500].map((num) => (
                <div key={num} className="relative z-10 flex flex-col items-center gap-1">
                  <span className="w-3.5 h-3.5 rounded-full bg-cyan-400 border-2 border-[#0B0E1A] shadow-neon-cyan" />
                  <span>+{num}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {currentCard.visualType === 'sharing-blocks' && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 space-y-2">
            <p className="text-xs font-black text-emerald-300 uppercase">Visual Equal Groups (12 ÷ 3 = 4)</p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((group) => (
                <div key={group} className="bg-[#0B0E1A] rounded-xl p-2 text-center border border-white/10">
                  <p className="text-[10px] font-black text-slate-400">Friend {group}</p>
                  <p className="text-sm mt-0.5">🍫🍫🍫🍫</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {currentCard.example && (
          <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-400/35 space-y-1">
            <p className="text-xs font-black text-cyan-300 uppercase tracking-wider">Step-by-Step Example</p>
            <p className="text-base font-black text-white whitespace-pre-line">{currentCard.example}</p>
          </div>
        )}

        {currentCard.tip && (
          <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/40 flex items-start gap-3">
            <Lightbulb className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-black text-amber-300 uppercase">SESA Buddy&apos;s Tip</p>
              <p className="text-sm font-bold text-amber-100">{currentCard.tip}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-white/10 gap-3">
          <button
            disabled={cardIndex === 0}
            onClick={() => setCardIndex((i) => Math.max(0, i - 1))}
            className="btn-chunky px-4 py-3 bg-white/10 hover:bg-white/15 text-slate-200 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          {!isLastCard ? (
            <button
              onClick={() => setCardIndex((i) => Math.min(cards.length - 1, i + 1))}
              className="btn-chunky px-6 py-3 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple text-sm"
            >
              <span>Next Card</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : lesson.quiz && lesson.quiz._count.questions > 0 ? (
            <button
              onClick={() => navigate(`/quizzes/${lesson.quiz!.id}`)}
              className="btn-chunky px-6 py-3 bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-chunky-green text-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>Start Quiz ({lesson.quiz._count.questions} Qs)</span>
            </button>
          ) : (
            <button
              disabled={completing}
              onClick={handleCompleteOnly}
              className="btn-chunky px-6 py-3 bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-chunky-green text-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{completing ? 'Completing...' : 'Complete Adventure'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 px-2">
        <SesaMascot
          size={54}
          mood={completedReward ? 'congratulations' : 'happy'}
          speech={
            completedReward
              ? 'Fantastic! You completed this adventure!'
              : 'Take your time — active study minutes count toward your daily goal!'
          }
        />
      </div>

      {showAssistant && (
        <AssistantWidget subject={lesson.unit.subject.name} onClose={() => setShowAssistant(false)} />
      )}
    </div>
  );
};
