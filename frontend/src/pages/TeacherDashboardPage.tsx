import React, { useEffect, useState } from 'react';
import { BookPlus, Flame, Gem, GraduationCap, Users } from 'lucide-react';
import { api, ApiError } from '../services/api';

interface AssignedStudent {
  id: string;
  fullName: string;
  email: string;
  gradeName: string;
  diamondBalance: number;
  currentStreakDays: number;
  completedLessonsCount: number;
  recentQuizzes: Array<{
    id: string;
    quizTitle: string;
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
  }>;
}

interface TeacherUnit {
  id: string;
  title: string;
  subject: { name: string };
  grade: { name: string };
}

export const TeacherDashboardPage: React.FC = () => {
  const [students, setStudents] = useState<AssignedStudent[]>([]);
  const [units, setUnits] = useState<TeacherUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [lessonForm, setLessonForm] = useState({
    unitId: '',
    title: '',
    description: '',
    orderIndex: 4,
    cardBody: '',
  });

  const loadData = async () => {
    try {
      const [stRes, unRes] = await Promise.all([
        api.get<{ students: AssignedStudent[] }>('/teacher/students'),
        api.get<{ units: TeacherUnit[] }>('/teacher/units'),
      ]);
      setStudents(stRes.students);
      setUnits(unRes.units);
      if (unRes.units[0] && !lessonForm.unitId) {
        setLessonForm((f) => ({ ...f, unitId: unRes.units[0].id }));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load teacher data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/teacher/lessons', {
        unitId: lessonForm.unitId,
        title: lessonForm.title,
        chapterName: 'Teacher Lesson',
        description: lessonForm.description,
        lessonType: 'LESSON',
        orderIndex: Number(lessonForm.orderIndex),
        estimatedMinutes: 5,
        contentCards: [{ title: lessonForm.title, body: lessonForm.cardBody }],
      });
      setNotice('New lesson created successfully!');
      setLessonForm((f) => ({ ...f, title: '', description: '', cardBody: '' }));
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create lesson.');
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading Teacher Hub...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center">
          <GraduationCap className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Teacher Hub</h1>
          <p className="text-sm font-bold text-slate-400">
            Track assigned students&apos; quiz performance and publish new lessons.
          </p>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-extrabold text-sm">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 font-bold text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-black text-lg text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-300" />
            <span>Assigned Students ({students.length})</span>
          </h2>

          {students.map((st) => (
            <div key={st.id} className="sesa-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-black text-lg text-white">{st.fullName}</h3>
                  <p className="text-xs font-bold text-slate-400">
                    {st.email} • {st.gradeName}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-black inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" /> {st.currentStreakDays}d
                  </span>
                  <span className="px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-300 text-xs font-black inline-flex items-center gap-1">
                    <Gem className="w-3.5 h-3.5" /> {st.diamondBalance}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-black">
                    {st.completedLessonsCount} lessons
                  </span>
                </div>
              </div>

              {st.recentQuizzes.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <p className="text-xs font-extrabold text-slate-400 uppercase">Recent Quiz Results</p>
                  {st.recentQuizzes.map((qz) => (
                    <div key={qz.id} className="flex justify-between text-xs font-bold text-slate-200">
                      <span>{qz.quizTitle}</span>
                      <span className="text-emerald-300">
                        {qz.correctCount}/{qz.totalQuestions} ({qz.scorePercent}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleCreateLesson} className="sesa-card p-5 space-y-3 h-fit">
          <h2 className="font-black text-lg text-white flex items-center gap-2">
            <BookPlus className="w-5 h-5 text-emerald-300" />
            <span>Create New Lesson</span>
          </h2>
          <select
            value={lessonForm.unitId}
            onChange={(e) => setLessonForm({ ...lessonForm, unitId: e.target.value })}
            className="sesa-input text-sm"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.grade.name} • {u.subject.name} • {u.title}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Lesson Title"
            value={lessonForm.title}
            onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
            className="sesa-input text-sm"
          />
          <input
            required
            placeholder="Description"
            value={lessonForm.description}
            onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
            className="sesa-input text-sm"
          />
          <input
            type="number"
            min={1}
            placeholder="Order Index"
            value={lessonForm.orderIndex}
            onChange={(e) => setLessonForm({ ...lessonForm, orderIndex: Number(e.target.value) })}
            className="sesa-input text-sm"
          />
          <textarea
            required
            placeholder="Lesson explanation card content..."
            value={lessonForm.cardBody}
            onChange={(e) => setLessonForm({ ...lessonForm, cardBody: e.target.value })}
            className="sesa-input text-sm"
          />
          <button
            type="submit"
            className="btn-chunky w-full py-3 bg-emerald-400 text-slate-950 shadow-chunky-green text-sm"
          >
            Publish Lesson
          </button>
        </form>
      </div>
    </div>
  );
};
