import React, { useEffect, useState } from 'react';
import { BookOpen, Gem, GraduationCap, Plus, ShieldCheck, Users } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { Grade, QuestionType, Subject, UserRole } from '../types';

interface AdminStats {
  totalStudents: number;
  totalTeachers: number;
  totalParents: number;
  totalSubjects: number;
  totalLessons: number;
  totalQuizAttempts: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  profile: {
    diamondBalance: number;
    currentStreakDays: number;
    grade: { name: string } | null;
  } | null;
}

interface UnitRow {
  id: string;
  title: string;
  subject: { id: string; name: string };
  grade: { id: string; name: string };
  lessons: Array<{
    id: string;
    title: string;
    quizzes: Array<{
      id: string;
      title: string;
      questions: Array<{
        id: string;
        prompt: string;
        type: QuestionType;
        explanation: string;
      }>;
    }>;
  }>;
}

export const AdminDashboardPage: React.FC = () => {
  const [tab, setTab] = useState<'subjects' | 'curriculum' | 'users' | 'rewards'>('subjects');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [rewardsCfg, setRewardsCfg] = useState({
    streak5Diamonds: 10,
    streak10Diamonds: 20,
    lessonDiamonds: 5,
    dailyGoalDiamonds: 10,
    xpPerCorrect: 10,
    xpPerLesson: 30,
    dailyChestDiamonds: 5,
  });

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Form states
  const [newSubName, setNewSubName] = useState('');
  const [newSubDesc, setNewSubDesc] = useState('');
  const [newSubPrice, setNewSubPrice] = useState(0);

  const [newGradeNum, setNewGradeNum] = useState(1);
  const [newGradeName, setNewGradeName] = useState('');

  const [unitForm, setUnitForm] = useState({
    subjectId: '',
    gradeId: '',
    title: '',
    worldName: '',
    description: '',
    orderIndex: 2,
  });

  const [lessonForm, setLessonForm] = useState({
    unitId: '',
    title: '',
    chapterName: 'Chapter 1',
    description: '',
    orderIndex: 1,
    cardTitle: '',
    cardBody: '',
  });

  const [questionForm, setQuestionForm] = useState({
    quizId: '',
    type: 'MULTIPLE_CHOICE' as QuestionType,
    prompt: '',
    optionsText: 'Option A, Option B, Option C, Option D',
    correctAnswer: '',
    explanation: '',
  });

  const [editingExplanation, setEditingExplanation] = useState<{ id: string; text: string } | null>(
    null
  );

  const loadAll = async () => {
    try {
      const [st, sub, gr, un, us, rc] = await Promise.all([
        api.get<AdminStats>('/admin/stats'),
        api.get<{ subjects: Subject[] }>('/subjects'),
        api.get<{ grades: Grade[] }>('/grades'),
        api.get<{ units: UnitRow[] }>('/admin/units'),
        api.get<{ users: AdminUserRow[] }>('/admin/users'),
        api.get<{ config: typeof rewardsCfg }>('/admin/rewards-config'),
      ]);
      setStats(st);
      setSubjects(sub.subjects);
      setGrades(gr.grades);
      setUnits(un.units);
      setUsers(us.users);
      setRewardsCfg(rc.config);
      if (sub.subjects[0] && !unitForm.subjectId) {
        setUnitForm((f) => ({ ...f, subjectId: sub.subjects[0].id }));
      }
      if (gr.grades[0] && !unitForm.gradeId) {
        setUnitForm((f) => ({ ...f, gradeId: gr.grades[0].id }));
      }
      if (un.units[0] && !lessonForm.unitId) {
        setLessonForm((f) => ({ ...f, unitId: un.units[0].id }));
      }
      const firstQuizId = un.units[0]?.lessons[0]?.quizzes[0]?.id;
      if (firstQuizId && !questionForm.quizId) {
        setQuestionForm((f) => ({ ...f, quizId: firstQuizId }));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load admin data.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setError('');
    setTimeout(() => setNotice(''), 3500);
  };

  const handlePriceUpdate = async (subjectId: string, priceInr: number) => {
    try {
      await api.put(`/admin/subjects/${subjectId}`, { priceInr: Math.max(0, priceInr) });
      flash('Subject price updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update price.');
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/subjects', {
        name: newSubName,
        description: newSubDesc,
        priceInr: Number(newSubPrice),
        color: '#0EA5E9',
        icon: 'BookOpen',
      });
      setNewSubName('');
      setNewSubDesc('');
      setNewSubPrice(0);
      flash('Subject created!');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create subject.');
    }
  };

  const handleCreateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/grades', { number: Number(newGradeNum), name: newGradeName });
      setNewGradeName('');
      flash('Grade created!');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Grade creation failed (number may already exist).');
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/units', {
        ...unitForm,
        orderIndex: Number(unitForm.orderIndex),
      });
      setUnitForm((f) => ({ ...f, title: '', description: '' }));
      flash('Unit created!');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create unit.');
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/lessons', {
        unitId: lessonForm.unitId,
        title: lessonForm.title,
        chapterName: lessonForm.chapterName,
        description: lessonForm.description,
        lessonType: 'LESSON',
        orderIndex: Number(lessonForm.orderIndex),
        estimatedMinutes: 5,
        contentCards: [{ title: lessonForm.cardTitle || lessonForm.title, body: lessonForm.cardBody }],
      });
      setLessonForm((f) => ({ ...f, title: '', description: '', cardTitle: '', cardBody: '' }));
      flash('Lesson & quiz created!');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create lesson.');
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const options =
        questionForm.type === 'MULTIPLE_CHOICE'
          ? questionForm.optionsText.split(',').map((s) => s.trim()).filter(Boolean)
          : questionForm.type === 'TRUE_FALSE'
          ? ['True', 'False']
          : undefined;
      await api.post('/admin/questions', {
        quizId: questionForm.quizId,
        type: questionForm.type,
        prompt: questionForm.prompt,
        options,
        correctAnswer: questionForm.correctAnswer,
        explanation: questionForm.explanation,
      });
      setQuestionForm((f) => ({ ...f, prompt: '', correctAnswer: '', explanation: '' }));
      flash('Question added to quiz!');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to add question.');
    }
  };

  const handleSaveExplanation = async () => {
    if (!editingExplanation) return;
    try {
      await api.put(`/admin/questions/${editingExplanation.id}`, {
        explanation: editingExplanation.text,
      });
      setEditingExplanation(null);
      flash('Explanation updated!');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update explanation.');
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    try {
      await api.patch(`/admin/users/${userId}/role`, { role });
      flash('User role updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update role.');
    }
  };

  const handleSaveRewardConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/admin/rewards-config', {
        streak5Diamonds: Number(rewardsCfg.streak5Diamonds),
        streak10Diamonds: Number(rewardsCfg.streak10Diamonds),
        lessonDiamonds: Number(rewardsCfg.lessonDiamonds),
        dailyGoalDiamonds: Number(rewardsCfg.dailyGoalDiamonds),
        xpPerCorrect: Number(rewardsCfg.xpPerCorrect),
        xpPerLesson: Number(rewardsCfg.xpPerLesson),
        dailyChestDiamonds: Number(rewardsCfg.dailyChestDiamonds),
      });
      flash('Reward rules updated!');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save reward rules.');
    }
  };

  const allQuizzes = units.flatMap((u) =>
    u.lessons.flatMap((l) =>
      l.quizzes.map((q) => ({
        id: q.id,
        label: `${u.grade.name} • ${u.subject.name} • ${l.title}`,
        questions: q.questions,
      }))
    )
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-violet-500/20 border border-violet-400/40 text-violet-300 flex items-center justify-center">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">SESA Admin Dashboard</h1>
          <p className="text-sm font-bold text-slate-400">
            Manage curriculum, adventure worlds, subject pricing, users, roles, and diamond/XP rules.
          </p>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sesa-card p-4">
            <p className="text-xs font-extrabold text-slate-400 uppercase flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-cyan-300" /> Students
            </p>
            <p className="text-2xl font-black text-white mt-1">{stats.totalStudents}</p>
          </div>
          <div className="sesa-card p-4">
            <p className="text-xs font-extrabold text-slate-400 uppercase flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-emerald-300" /> Subjects
            </p>
            <p className="text-2xl font-black text-white mt-1">{stats.totalSubjects}</p>
          </div>
          <div className="sesa-card p-4">
            <p className="text-xs font-extrabold text-slate-400 uppercase flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-violet-300" /> Lessons
            </p>
            <p className="text-2xl font-black text-white mt-1">{stats.totalLessons}</p>
          </div>
          <div className="sesa-card p-4">
            <p className="text-xs font-extrabold text-slate-400 uppercase flex items-center gap-1">
              <Gem className="w-3.5 h-3.5 text-amber-300" /> Quiz Attempts
            </p>
            <p className="text-2xl font-black text-white mt-1">{stats.totalQuizAttempts}</p>
          </div>
        </div>
      )}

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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['subjects', 'Subjects & Pricing'],
            ['curriculum', 'Grades, Units & Questions'],
            ['users', 'Users & Roles'],
            ['rewards', 'Reward Config'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 rounded-2xl font-extrabold text-sm border transition ${
              tab === key
                ? 'bg-violet-600 border-violet-400 text-white shadow-neon-purple'
                : 'bg-[#13182E] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab: Subjects & Pricing */}
      {tab === 'subjects' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="sesa-card p-5 space-y-4">
            <h2 className="font-black text-lg text-white">Manage Subject Prices (₹ INR)</h2>
            <div className="space-y-3">
              {subjects.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3.5 rounded-2xl bg-[#0B0E1A]/80 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-black text-white">{sub.name}</p>
                    <p className="text-xs font-bold text-slate-400">
                      Current: {sub.priceInr === 0 ? 'FREE' : `₹${sub.priceInr}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      defaultValue={sub.priceInr}
                      id={`price-${sub.id}`}
                      className="w-20 px-2.5 py-1.5 rounded-xl bg-[#13182E] border border-white/15 font-bold text-sm text-white"
                    />
                    <button
                      onClick={() => {
                        const input = document.getElementById(`price-${sub.id}`) as HTMLInputElement;
                        handlePriceUpdate(sub.id, Number(input.value));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 text-xs font-black hover:brightness-110"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleCreateSubject}
            className="sesa-card p-5 space-y-4 h-fit"
          >
            <h2 className="font-black text-lg text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-300" />
              <span>Create New Subject</span>
            </h2>
            <input
              required
              placeholder="Subject name (e.g. Computer Science)"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              className="sesa-input text-sm"
            />
            <textarea
              required
              placeholder="Short description..."
              value={newSubDesc}
              onChange={(e) => setNewSubDesc(e.target.value)}
              className="sesa-input text-sm"
            />
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                Price in ₹ (0 = FREE)
              </label>
              <input
                type="number"
                min={0}
                value={newSubPrice}
                onChange={(e) => setNewSubPrice(Number(e.target.value))}
                className="sesa-input text-sm"
              />
            </div>
            <button
              type="submit"
              className="btn-chunky w-full py-3 bg-emerald-400 text-slate-950 shadow-chunky-green text-sm"
            >
              Add Subject
            </button>
          </form>
        </div>
      )}

      {/* Tab: Curriculum */}
      {tab === 'curriculum' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreateUnit} className="sesa-card p-5 space-y-3">
              <h2 className="font-black text-lg text-white">Create Unit / World Level</h2>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={unitForm.subjectId}
                  onChange={(e) => setUnitForm({ ...unitForm, subjectId: e.target.value })}
                  className="sesa-input py-2.5 text-sm"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={unitForm.gradeId}
                  onChange={(e) => setUnitForm({ ...unitForm, gradeId: e.target.value })}
                  className="sesa-input py-2.5 text-sm"
                >
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Unit Title"
                value={unitForm.title}
                onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              />
              <input
                placeholder="Adventure World Name (e.g. Fraction Forest)"
                value={unitForm.worldName}
                onChange={(e) => setUnitForm({ ...unitForm, worldName: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              />
              <input
                required
                placeholder="Unit Description"
                value={unitForm.description}
                onChange={(e) => setUnitForm({ ...unitForm, description: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              />
              <input
                type="number"
                min={1}
                placeholder="Order Index"
                value={unitForm.orderIndex}
                onChange={(e) => setUnitForm({ ...unitForm, orderIndex: Number(e.target.value) })}
                className="sesa-input py-2.5 text-sm"
              />
              <button
                type="submit"
                className="btn-chunky w-full py-2.5 bg-cyan-500 text-slate-950 shadow-chunky-blue text-sm"
              >
                Create Unit
              </button>
            </form>

            <form onSubmit={handleCreateLesson} className="sesa-card p-5 space-y-3">
              <h2 className="font-black text-lg text-white">Create Lesson</h2>
              <select
                value={lessonForm.unitId}
                onChange={(e) => setLessonForm({ ...lessonForm, unitId: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.grade.name} • {u.subject.name} • {u.title}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Lesson Title"
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                  className="sesa-input py-2.5 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Order"
                  value={lessonForm.orderIndex}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, orderIndex: Number(e.target.value) })
                  }
                  className="sesa-input py-2.5 text-sm"
                />
              </div>
              <input
                required
                placeholder="Lesson Description"
                value={lessonForm.description}
                onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              />
              <textarea
                required
                placeholder="Study Card Content..."
                value={lessonForm.cardBody}
                onChange={(e) => setLessonForm({ ...lessonForm, cardBody: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              />
              <button
                type="submit"
                className="btn-chunky w-full py-2.5 bg-emerald-400 text-slate-950 shadow-chunky-green text-sm"
              >
                Create Lesson &amp; Quiz
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreateQuestion} className="sesa-card p-5 space-y-3">
              <h2 className="font-black text-lg text-white">Add Question to Quiz</h2>
              <select
                value={questionForm.quizId}
                onChange={(e) => setQuestionForm({ ...questionForm, quizId: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              >
                {allQuizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.label}
                  </option>
                ))}
              </select>
              <select
                value={questionForm.type}
                onChange={(e) =>
                  setQuestionForm({ ...questionForm, type: e.target.value as QuestionType })
                }
                className="sesa-input py-2.5 text-sm"
              >
                <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                <option value="TRUE_FALSE">True / False</option>
                <option value="NUMERIC">Numeric</option>
                <option value="FILL_IN_THE_BLANK">Fill in the Blank</option>
                <option value="BASIC_TYPING">Basic Typing</option>
              </select>
              <input
                required
                placeholder="Question prompt"
                value={questionForm.prompt}
                onChange={(e) => setQuestionForm({ ...questionForm, prompt: e.target.value })}
                className="sesa-input py-2.5 text-sm"
              />
              {questionForm.type === 'MULTIPLE_CHOICE' && (
                <input
                  placeholder="Comma-separated options (A, B, C, D)"
                  value={questionForm.optionsText}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, optionsText: e.target.value })
                  }
                  className="sesa-input py-2.5 text-sm"
                />
              )}
              <input
                required
                placeholder="Correct Answer (for True/False use true or false)"
                value={questionForm.correctAnswer}
                onChange={(e) =>
                  setQuestionForm({ ...questionForm, correctAnswer: e.target.value })
                }
                className="sesa-input py-2.5 text-sm"
              />
              <textarea
                required
                placeholder="Simple step-by-step explanation..."
                value={questionForm.explanation}
                onChange={(e) =>
                  setQuestionForm({ ...questionForm, explanation: e.target.value })
                }
                className="sesa-input py-2.5 text-sm"
              />
              <button
                type="submit"
                className="btn-chunky w-full py-2.5 bg-violet-600 text-white shadow-chunky-purple text-sm"
              >
                Add Question
              </button>
            </form>

            <div className="sesa-card p-5 space-y-3">
              <h2 className="font-black text-lg text-white">Edit Question Explanations</h2>
              <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                {allQuizzes
                  .flatMap((q) => q.questions)
                  .slice(0, 12)
                  .map((ques) => (
                    <div key={ques.id} className="p-3 rounded-2xl bg-[#0B0E1A]/80 border border-white/10 space-y-1.5">
                      <p className="font-black text-xs text-white">{ques.prompt}</p>
                      {editingExplanation?.id === ques.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={editingExplanation.text}
                            onChange={(e) =>
                              setEditingExplanation({ id: ques.id, text: e.target.value })
                            }
                            className="sesa-input py-2 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={handleSaveExplanation}
                              className="px-3 py-1 rounded-lg bg-emerald-400 text-slate-950 text-xs font-black"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingExplanation(null)}
                              className="px-3 py-1 rounded-lg bg-white/10 text-slate-300 text-xs font-extrabold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-400 line-clamp-2">
                            {ques.explanation}
                          </p>
                          <button
                            onClick={() =>
                              setEditingExplanation({ id: ques.id, text: ques.explanation })
                            }
                            className="text-xs font-extrabold text-cyan-300 shrink-0 hover:underline"
                          >
                            Edit
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
              </div>

              <form onSubmit={handleCreateGrade} className="pt-3 border-t border-white/10 flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={newGradeNum}
                  onChange={(e) => setNewGradeNum(Number(e.target.value))}
                  className="w-16 px-2.5 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-white font-bold text-xs"
                />
                <input
                  required
                  placeholder="Grade name (e.g. 12th Honors)"
                  value={newGradeName}
                  onChange={(e) => setNewGradeName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-white font-bold text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-violet-600 text-white text-xs font-black"
                >
                  + Grade
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Users & Roles */}
      {tab === 'users' && (
        <div className="sesa-card p-5 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-black text-slate-400 uppercase">
                <th className="py-2.5 pr-4">Name</th>
                <th className="py-2.5 pr-4">Email</th>
                <th className="py-2.5 pr-4">Grade</th>
                <th className="py-2.5 pr-4">Diamonds</th>
                <th className="py-2.5">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 font-bold">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4 text-white">{u.fullName}</td>
                  <td className="py-3 pr-4 text-slate-400">{u.email}</td>
                  <td className="py-3 pr-4 text-slate-300">{u.profile?.grade?.name || '—'}</td>
                  <td className="py-3 pr-4 text-cyan-300">{u.profile?.diamondBalance ?? 0} 💎</td>
                  <td className="py-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                      className="px-3 py-1.5 rounded-xl border border-white/15 bg-[#0B0E1A] text-white text-xs font-black"
                    >
                      <option value="STUDENT">STUDENT</option>
                      <option value="TEACHER">TEACHER</option>
                      <option value="PARENT">PARENT</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Reward Config */}
      {tab === 'rewards' && (
        <form
          onSubmit={handleSaveRewardConfig}
          className="sesa-card p-6 max-w-lg space-y-4"
        >
          <h2 className="font-black text-lg text-white">Configurable Diamond &amp; XP Rules</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                5 Correct in a Row
              </label>
              <input
                type="number"
                min={0}
                value={rewardsCfg.streak5Diamonds}
                onChange={(e) =>
                  setRewardsCfg({ ...rewardsCfg, streak5Diamonds: Number(e.target.value) })
                }
                className="sesa-input py-2.5"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                10 Correct in a Row
              </label>
              <input
                type="number"
                min={0}
                value={rewardsCfg.streak10Diamonds}
                onChange={(e) =>
                  setRewardsCfg({ ...rewardsCfg, streak10Diamonds: Number(e.target.value) })
                }
                className="sesa-input py-2.5"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                Lesson Completion
              </label>
              <input
                type="number"
                min={0}
                value={rewardsCfg.lessonDiamonds}
                onChange={(e) =>
                  setRewardsCfg({ ...rewardsCfg, lessonDiamonds: Number(e.target.value) })
                }
                className="sesa-input py-2.5"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                Daily Goal Complete
              </label>
              <input
                type="number"
                min={0}
                value={rewardsCfg.dailyGoalDiamonds}
                onChange={(e) =>
                  setRewardsCfg({ ...rewardsCfg, dailyGoalDiamonds: Number(e.target.value) })
                }
                className="sesa-input py-2.5"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                XP Per Correct Answer
              </label>
              <input
                type="number"
                min={0}
                value={rewardsCfg.xpPerCorrect}
                onChange={(e) =>
                  setRewardsCfg({ ...rewardsCfg, xpPerCorrect: Number(e.target.value) })
                }
                className="sesa-input py-2.5"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                XP Per Lesson
              </label>
              <input
                type="number"
                min={0}
                value={rewardsCfg.xpPerLesson}
                onChange={(e) =>
                  setRewardsCfg({ ...rewardsCfg, xpPerLesson: Number(e.target.value) })
                }
                className="sesa-input py-2.5"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-400 mb-1">
                Daily Chest Diamonds
              </label>
              <input
                type="number"
                min={0}
                value={rewardsCfg.dailyChestDiamonds}
                onChange={(e) =>
                  setRewardsCfg({ ...rewardsCfg, dailyChestDiamonds: Number(e.target.value) })
                }
                className="sesa-input py-2.5"
              />
            </div>
          </div>
          <button
            type="submit"
            className="btn-chunky px-6 py-3 bg-emerald-400 text-slate-950 shadow-chunky-green text-sm"
          >
            Save Reward Config
          </button>
        </form>
      )}
    </div>
  );
};
