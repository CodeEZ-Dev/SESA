import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Crown, Lock, Play, Sparkles, Star } from 'lucide-react';
import { api } from '../services/api';
import { SubjectIcon } from '../components/SubjectIcon';
import { SesaMascot } from '../components/SesaMascot';
import { Grade, SubjectPath } from '../types';

export const LearningPathPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSubjectId = searchParams.get('subjectId') || '';

  const [paths, setPaths] = useState<SubjectPath[]>([]);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<{ grade: Grade | null; paths: SubjectPath[] }>('/learning-path')
      .then((res) => {
        setPaths(res.paths);
        setGrade(res.grade);
        if (!activeSubjectId && res.paths.length > 0) {
          setSearchParams({ subjectId: res.paths[0].subject.id }, { replace: true });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading Adventure Worlds...</div>;
  }

  const currentPath = paths.find((p) => p.subject.id === activeSubjectId) || paths[0];

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Adventure Worlds</h1>
          <p className="text-sm font-bold text-slate-400">
            {grade ? `${grade.name} Learning Map` : 'Choose a world and complete levels to earn stars!'}
          </p>
        </div>
        <SesaMascot mood="happy" size={56} speech="Pick a glowing level to begin!" />
      </div>

      {/* World Selector */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
        {paths.map((p) => {
          const isActive = currentPath?.subject.id === p.subject.id;
          return (
            <button
              key={p.subject.id}
              onClick={() => setSearchParams({ subjectId: p.subject.id })}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl border font-black text-sm transition ${
                isActive
                  ? 'border-cyan-400 bg-violet-600/25 text-cyan-200 shadow-neon-cyan'
                  : 'border-white/10 bg-[#13182E] text-slate-400 hover:text-white'
              }`}
            >
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-white"
                style={{ backgroundColor: p.subject.color }}
              >
                <SubjectIcon icon={p.subject.icon} className="w-3.5 h-3.5" />
              </span>
              <span>{p.subject.name} World</span>
              {!p.subject.isUnlocked && <Lock className="w-3.5 h-3.5 text-amber-300" />}
            </button>
          );
        })}
      </div>

      {currentPath && !currentPath.subject.isUnlocked && (
        <div className="sesa-card border-amber-400/40 bg-amber-500/10 p-6 text-center space-y-3">
          <Lock className="w-10 h-10 text-amber-300 mx-auto" />
          <h2 className="text-xl font-black text-white">
            {currentPath.subject.name} World is Locked (₹{currentPath.subject.priceInr})
          </h2>
          <p className="text-sm font-bold text-slate-300">
            Unlock this world with our safe Demo Purchase to explore all its levels!
          </p>
          <button
            onClick={() => navigate('/subjects')}
            className="btn-chunky px-6 py-3 bg-amber-400 hover:brightness-110 text-slate-950 shadow-chunky-yellow"
          >
            Go to Subjects &amp; Unlock
          </button>
        </div>
      )}

      {currentPath && currentPath.units.length === 0 && (
        <div className="sesa-card p-8 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-cyan-300 mx-auto" />
          <p className="font-black text-white">No world levels published for this grade yet.</p>
          <p className="text-sm font-bold text-slate-400">
            Try switching to 3rd Standard or 5th Standard in your Profile, or ask your Teacher/Admin to add levels!
          </p>
        </div>
      )}

      {currentPath?.units.map((unit) => (
        <div key={unit.id} className="space-y-5">
          <div
            className="rounded-3xl p-5 text-white border border-white/20 shadow-neon-purple flex items-center justify-between gap-4"
            style={{
              background: `linear-gradient(135deg, ${unit.color || currentPath.subject.color}, #6D28D9)`,
            }}
          >
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-black/30 text-[11px] font-black uppercase">
                  Level {unit.levelNumber || unit.orderIndex} • {unit.gradeName}
                </span>
                {unit.isBoss && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black inline-flex items-center gap-1">
                    <Crown className="w-3 h-3" /> BOSS CHALLENGE
                  </span>
                )}
              </div>
              <h2 className="text-xl font-black">{unit.worldName || unit.title}</h2>
              <p className="text-sm font-semibold text-white/90">{unit.description}</p>
            </div>
            <Star className="w-9 h-9 text-amber-300 fill-amber-300 shrink-0" />
          </div>

          <div className="flex flex-col items-center space-y-5 py-2">
            {unit.lessons.map((lesson, idx) => {
              const offsets = [
                'translate-x-0',
                'translate-x-7 sm:translate-x-12',
                'translate-x-0',
                '-translate-x-7 sm:-translate-x-12',
              ];
              const offsetClass = offsets[idx % offsets.length];

              const isLocked = lesson.status === 'LOCKED';
              const isCompleted = lesson.status === 'COMPLETED';
              const isActive = lesson.status === 'AVAILABLE' || lesson.status === 'IN_PROGRESS';

              return (
                <div key={lesson.id} className={`flex flex-col items-center ${offsetClass}`}>
                  {isActive && (
                    <span className="mb-2 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-400 text-emerald-300 text-xs font-black shadow-neon-green animate-bounce">
                      PLAY LEVEL
                    </span>
                  )}

                  <button
                    disabled={isLocked}
                    onClick={() => navigate(`/lessons/${lesson.id}`)}
                    className={`group flex flex-col items-center focus:outline-none ${
                      isLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                    }`}
                    aria-label={lesson.title}
                  >
                    <div
                      className={`w-20 h-20 rounded-full flex items-center justify-center border-4 transition-all ${
                        isCompleted
                          ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.45)] group-hover:scale-105'
                          : isActive
                          ? 'bg-gradient-to-br from-emerald-400 to-cyan-400 border-white text-slate-950 shadow-neon-green ring-4 ring-emerald-400/25 group-hover:scale-105'
                          : 'bg-[#1A213D] border-white/10 text-slate-500'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="w-9 h-9 stroke-[3]" />
                      ) : isLocked ? (
                        <Lock className="w-7 h-7" />
                      ) : lesson.lessonType === 'FINAL_ASSESSMENT' ? (
                        <Crown className="w-8 h-8" />
                      ) : (
                        <Play className="w-8 h-8 fill-slate-950 ml-1" />
                      )}
                    </div>

                    <div className="mt-2 text-center max-w-[230px]">
                      <p className="font-black text-sm text-white">{lesson.title}</p>
                      <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-slate-400 mt-0.5">
                        <span>{lesson.lessonType.replace('_', ' ')}</span>
                        <span>• {lesson.estimatedMinutes}m</span>
                        {isCompleted && (
                          <span className="text-amber-300 font-black ml-1">
                            {'★'.repeat(Math.max(1, lesson.starsEarned || 2))}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
