import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { api, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { SesaMascot } from '../components/SesaMascot';
import { SubjectIcon } from '../components/SubjectIcon';
import { Grade, Subject, User } from '../types';

const GOAL_OPTIONS = [
  { minutes: 10, label: '10 minutes per day', tag: 'Warm-up', desc: 'Light daily habit' },
  { minutes: 20, label: '20 minutes per day', tag: 'Steady', desc: 'Great balanced pace' },
  { minutes: 30, label: '30 minutes per day', tag: 'Hero', desc: 'Recommended for Adventure Worlds' },
  { minutes: 60, label: '1 hour per day', tag: 'Legend', desc: 'Maximum XP & mastery' },
];

const LEARNING_STYLES = [
  { id: 'visual', title: 'Visual & Diagrams', desc: 'Pictures, number lines & neon charts', icon: '🎨' },
  { id: 'practice', title: 'Hands-on Puzzles', desc: 'Step-by-step practice & quick quests', icon: '🧩' },
  { id: 'story', title: 'Story Adventures', desc: 'Characters, worlds & real-life examples', icon: '📖' },
  { id: 'games', title: 'Speed Mini-Games', desc: 'Fast streak combos & skill battles', icon: '🎮' },
];

const INTEREST_CHIPS = ['Space & Planets', 'Math Puzzles', 'Languages', 'Nature & Plants', 'History Quests', 'Brain Teasers'];
const AVATARS = ['🦊', '🦉', '🐼', '🦁', '🚀', '🌟'];

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();

  const [step, setStep] = useState(1);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [avatarEmoji, setAvatarEmoji] = useState(user?.profile?.avatarEmoji || '🦊');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(20);
  const [learningStyle, setLearningStyle] = useState('visual');
  const [interests, setInterests] = useState<string[]>(['Math Puzzles', 'Space & Planets']);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get<{ subjects: Subject[] }>('/subjects'),
      api.get<{ grades: Grade[] }>('/grades'),
    ])
      .then(([subRes, gradeRes]) => {
        setSubjects(subRes.subjects);
        setGrades(gradeRes.grades);
        const freeDefaults = subRes.subjects.filter((s) => s.priceInr === 0).slice(0, 2).map((s) => s.id);
        setSelectedSubjectIds(freeDefaults);
        const std5 = gradeRes.grades.find((g) => g.number === 5) || gradeRes.grades[0];
        if (std5) setSelectedGradeId(std5.id);
      })
      .catch(() => setError('Could not load onboarding options.'))
      .finally(() => setLoading(false));
  }, []);

  const toggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleFinish = async () => {
    setError('');
    setSaving(true);
    try {
      await api.patch('/auth/profile', { avatarEmoji }).catch(() => {});
      const res = await api.post<{ user: User }>('/auth/onboarding', {
        subjectIds: selectedSubjectIds,
        gradeId: selectedGradeId,
        dailyGoalMinutes,
        learningStyle,
        interests,
      });
      setUser(res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save your preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center neon-grid-bg">
        <div className="text-center space-y-3">
          <SesaMascot size={78} mood="happy" className="mx-auto animate-bounce" />
          <p className="font-extrabold text-cyan-300">Booting your SESA Adventure...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen neon-grid-bg py-6 px-4 flex flex-col items-center">
      <div className="w-full max-w-2xl mb-6 space-y-2">
        <div className="flex items-center justify-between text-xs font-black text-slate-400">
          <span className="text-cyan-300 uppercase tracking-wider">SESA Setup</span>
          <span>Step {step} of 7</span>
        </div>
        <div className="h-3.5 bg-[#13182E] border border-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 rounded-full transition-all duration-300"
            style={{ width: `${(step / 7) * 100}%` }}
          />
        </div>
      </div>

      <div className="w-full max-w-2xl sesa-card border-violet-500/30 shadow-neon-purple p-6 sm:p-8 animate-pop-in">
        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-sm font-bold">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="text-center space-y-6 py-3">
            <div className="flex justify-center">
              <SesaMascot size={115} mood="welcome" className="animate-float-slow" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-black">
                Learn. Play. Explore. Achieve.
              </span>
              <h1 className="text-3xl sm:text-4xl font-black text-white">
                Welcome to SESA! Let&apos;s start your learning journey.
              </h1>
              <p className="text-slate-300 font-semibold max-w-md mx-auto">
                Unlock adventure worlds, conquer interactive quests, earn diamonds, and level up with SESA Buddy!
              </p>
            </div>
            <button
              onClick={() => setStep(2)}
              className="btn-chunky px-8 py-4 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple text-lg"
            >
              <span>Let&apos;s Go!</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-2xl font-black text-white">Choose Your Explorer Avatar</h2>
              <p className="text-sm font-bold text-slate-400">
                Welcome, <span className="text-cyan-300">{user?.fullName || 'Explorer'}</span>! Pick an avatar for your profile.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 py-2">
              {AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatarEmoji(emoji)}
                  className={`w-16 h-16 rounded-3xl text-3xl flex items-center justify-center border-2 transition-all ${
                    avatarEmoji === emoji
                      ? 'border-cyan-400 bg-violet-500/25 scale-110 shadow-neon-cyan'
                      : 'border-white/10 bg-[#0B0E1A] hover:border-white/30'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-[#0B0E1A]/80 border border-white/10 text-xs font-bold text-slate-400 space-y-1">
              <p>Account Email: <span className="text-white">{user?.email}</span></p>
              <p>Privacy Protection: Only your first name &amp; avatar are shown on optional leaderboards.</p>
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(1)} className="btn-chunky px-5 py-3 bg-white/10 text-slate-200">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button onClick={() => setStep(3)} className="btn-chunky px-6 py-3 bg-violet-600 text-white shadow-chunky-purple">
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-2xl font-black text-white">Select Your Learning Worlds</h2>
              <p className="text-sm font-bold text-slate-400">
                Pick the subjects you want to explore. Paid worlds unlock safely with Demo Purchase.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {subjects.map((sub) => {
                const selected = selectedSubjectIds.includes(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => toggleSubject(sub.id)}
                    className={`relative p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3.5 ${
                      selected
                        ? 'border-cyan-400 bg-violet-500/20 shadow-neon-cyan'
                        : 'border-white/10 hover:border-white/25 bg-[#0B0E1A]/70'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: sub.color }}
                    >
                      <SubjectIcon icon={sub.icon} className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-black text-white">{sub.name}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                            sub.priceInr === 0
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {sub.priceInr === 0 ? 'FREE' : `₹${sub.priceInr}`}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-400 mt-1 line-clamp-2">
                        {sub.description}
                      </p>
                    </div>
                    {selected && <CheckCircle2 className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(2)} className="btn-chunky px-5 py-3 bg-white/10 text-slate-200">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                disabled={selectedSubjectIds.length === 0}
                onClick={() => setStep(4)}
                className="btn-chunky px-6 py-3 bg-violet-600 text-white shadow-chunky-purple"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-300 text-xs font-black">
                <GraduationCap className="w-4 h-4" />
                <span>School Standard (1st – 12th)</span>
              </div>
              <h2 className="text-2xl font-black text-white">Which grade are you in?</h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {grades.map((g) => {
                const active = selectedGradeId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGradeId(g.id)}
                    className={`p-3.5 rounded-2xl border-2 font-black text-sm transition-all ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 shadow-neon-cyan'
                        : 'border-white/10 bg-[#0B0E1A]/70 hover:border-white/25 text-slate-300'
                    }`}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(3)} className="btn-chunky px-5 py-3 bg-white/10 text-slate-200">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                disabled={!selectedGradeId}
                onClick={() => setStep(5)}
                className="btn-chunky px-6 py-3 bg-violet-600 text-white shadow-chunky-purple"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-black">
                <Clock className="w-4 h-4" />
                <span>Daily Goal</span>
              </div>
              <h2 className="text-2xl font-black text-white">
                How much time do you want to study every day?
              </h2>
            </div>

            <div className="space-y-3">
              {GOAL_OPTIONS.map((opt) => {
                const active = dailyGoalMinutes === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => setDailyGoalMinutes(opt.minutes)}
                    className={`w-full p-4 rounded-2xl border-2 flex items-center justify-between transition-all ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200 shadow-neon-green'
                        : 'border-white/10 bg-[#0B0E1A]/70 hover:border-white/25 text-slate-200'
                    }`}
                  >
                    <div className="text-left">
                      <p className="font-black text-base">{opt.label}</p>
                      <p className="text-xs font-semibold text-slate-400">{opt.desc}</p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-black ${
                        active ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {opt.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(4)} className="btn-chunky px-5 py-3 bg-white/10 text-slate-200">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button onClick={() => setStep(6)} className="btn-chunky px-6 py-3 bg-violet-600 text-white shadow-chunky-purple">
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 text-violet-300 text-xs font-black">
                <Compass className="w-4 h-4" />
                <span>Personalise Your Adventure</span>
              </div>
              <h2 className="text-2xl font-black text-white">How do you love to learn?</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LEARNING_STYLES.map((st) => {
                const active = learningStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setLearningStyle(st.id)}
                    className={`p-3.5 rounded-2xl border-2 text-left transition ${
                      active
                        ? 'border-violet-400 bg-violet-500/20 shadow-neon-purple'
                        : 'border-white/10 bg-[#0B0E1A]/70 hover:border-white/25'
                    }`}
                  >
                    <div className="text-2xl mb-1">{st.icon}</div>
                    <p className="font-black text-sm text-white">{st.title}</p>
                    <p className="text-xs font-semibold text-slate-400">{st.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-black text-slate-400 uppercase">Pick your favorite topics</p>
              <div className="flex flex-wrap gap-2">
                {INTEREST_CHIPS.map((chip) => {
                  const active = interests.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => toggleInterest(chip)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition ${
                        active
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                          : 'bg-[#0B0E1A] border-white/10 text-slate-400'
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(5)} className="btn-chunky px-5 py-3 bg-white/10 text-slate-200">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button onClick={() => setStep(7)} className="btn-chunky px-6 py-3 bg-violet-600 text-white shadow-chunky-purple">
                <span>See My Journey</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="text-center space-y-6 py-2">
            <div className="flex justify-center">
              <SesaMascot size={96} mood="celebrating" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                Your Personalised SESA Journey is Ready!
              </h2>
              <p className="text-sm font-bold text-slate-400">
                SESA Buddy crafted your custom adventure map:
              </p>
            </div>

            <div className="bg-[#0B0E1A]/80 rounded-2xl border border-white/10 p-4 text-left space-y-2.5 text-sm font-bold">
              <div className="flex justify-between">
                <span className="text-slate-400">Explorer:</span>
                <span className="text-white">{avatarEmoji} {user?.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Grade:</span>
                <span className="text-cyan-300">{grades.find((g) => g.id === selectedGradeId)?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Daily Goal:</span>
                <span className="text-emerald-300">{dailyGoalMinutes} minutes / day</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Style:</span>
                <span className="text-violet-300 capitalize">{learningStyle}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-400 shrink-0">Worlds:</span>
                <span className="text-white text-right">
                  {subjects
                    .filter((s) => selectedSubjectIds.includes(s.id))
                    .map((s) => s.name)
                    .join(', ')}
                </span>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(6)} className="btn-chunky px-5 py-3 bg-white/10 text-slate-200">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                disabled={saving}
                onClick={handleFinish}
                className="btn-chunky px-8 py-3.5 bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-chunky-green text-base"
              >
                <Sparkles className="w-5 h-5" />
                <span>{saving ? 'Launching...' : 'Start Learning!'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
