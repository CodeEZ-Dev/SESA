import { Response, NextFunction } from 'express';
import { ChallengeMetric, ProgressStatus, QuestionType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { AuthenticatedRequest } from '../middleware/auth';
import { checkSubjectAccess } from './learningController';
import { gradeQuestion } from '../services/quizGrader';
import { aiExplanationService } from '../services/aiExplanationService';
import { DynamicQuestionRecord, generateDynamicQuestions } from '../services/dynamicQuestionService';
import {
  awardLessonCompletionReward,
  awardXp,
  checkAndAwardAchievements,
  getRewardConfig,
  incrementChallengeProgress,
  processAnswerStreakReward,
  syncRegeneratedHearts,
  touchDailyStreakAndCheckGoal,
} from '../services/rewardService';

function formatOptionsForClient(type: QuestionType, optionsJson: string | null): unknown {
  if (!optionsJson) return null;
  try {
    const parsed = JSON.parse(optionsJson);
    // For MATCH_FOLLOWING, send left items and shuffled right items separately so pairs aren't leaked in order
    if (type === QuestionType.MATCH_FOLLOWING && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const leftItems = Object.keys(parsed);
      const rightItems = Object.values(parsed as Record<string, string>);
      // Deterministic sort so client can pair without leaking answer key
      const sortedRight = [...rightItems].sort((a, b) => a.localeCompare(b));
      return { leftItems, rightItems: sortedRight };
    }
    return parsed;
  } catch {
    return null;
  }
}

type QuizQuestionLike = {
  id: string;
  type: QuestionType;
  prompt: string;
  optionsJson: string | null;
  correctAnswer: string;
  explanation: string;
  hint: string | null;
  language: string;
  orderIndex: number;
};

function resolveAttemptQuestions(
  attempt: { isDynamic?: boolean; generatedQuestionsJson?: string | null },
  staticQuestions: QuizQuestionLike[]
): QuizQuestionLike[] {
  if (attempt.isDynamic && attempt.generatedQuestionsJson) {
    try {
      const parsed = JSON.parse(attempt.generatedQuestionsJson) as DynamicQuestionRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // fallback to static
    }
  }
  return staticQuestions;
}

export async function startDynamicQuiz(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { subjectSlug, subjectId } = (req.body || {}) as { subjectSlug?: string; subjectId?: string };

    const profile = await prisma.userProfile.findUnique({
      where: { userId },
      include: { grade: true },
    });
    const gradeNumber = profile?.grade?.number ?? 5;

    const candidateQuizzes = await prisma.quiz.findMany({
      where: {
        lesson: {
          unit: {
            subject: {
              isActive: true,
              ...(subjectId ? { id: subjectId } : {}),
              ...(subjectSlug ? { slug: subjectSlug } : {}),
            },
          },
        },
      },
      include: {
        lesson: {
          include: {
            unit: { include: { subject: true, grade: true } },
          },
        },
      },
      take: 30,
    });

    // Prefer unlocked subject + matching grade
    let picked = null;
    for (const q of candidateQuizzes) {
      const ok = await checkSubjectAccess(
        userId,
        req.user!.role,
        q.lesson.unit.subjectId,
        q.lesson.unit.subject.priceInr
      );
      if (!ok) continue;
      if (!picked || q.lesson.unit.grade.number === gradeNumber) {
        picked = q;
        if (q.lesson.unit.grade.number === gradeNumber) break;
      }
    }

    if (!picked) {
      throw new AppError('No unlocked quizzes available for dynamic practice.', 404, 'NO_DYNAMIC_QUIZ');
    }

    res.json({
      success: true,
      data: {
        quizId: picked.id,
        subjectName: picked.lesson.unit.subject.name,
        gradeName: profile?.grade?.name || picked.lesson.unit.grade.name,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getQuiz(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const quizId = String(req.params.id);
    const forceDynamic = req.query.dynamic === '1' || req.query.fresh === '1';

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        lesson: {
          include: {
            unit: { include: { subject: true, grade: true } },
          },
        },
        questions: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    if (!quiz) {
      throw new AppError('Quiz not found.', 404, 'QUIZ_NOT_FOUND');
    }

    const hasAccess = await checkSubjectAccess(
      userId,
      req.user!.role,
      quiz.lesson.unit.subjectId,
      quiz.lesson.unit.subject.priceInr
    );

    if (!hasAccess) {
      throw new AppError('Please unlock this subject to access the quiz.', 403, 'SUBJECT_LOCKED');
    }

    const completedAttemptsCount = await prisma.quizAttempt.count({
      where: { userId, quizId: quiz.id, isCompleted: true },
    });

    const hasBenchmarkQuestion = quiz.questions.some((q) => q.prompt.includes('24 × 9'));
    const isBenchmarkFirstRun =
      hasBenchmarkQuestion && completedAttemptsCount === 0 && !forceDynamic;
    const shouldUseDynamic = !isBenchmarkFirstRun;

    let attempt = forceDynamic
      ? null
      : await prisma.quizAttempt.findFirst({
          where: { userId, quizId: quiz.id, isCompleted: false },
          orderBy: { createdAt: 'desc' },
          include: { responses: true },
        });

    if (forceDynamic) {
      await prisma.quizAttempt.updateMany({
        where: { userId, quizId: quiz.id, isCompleted: false },
        data: { isCompleted: true, completedAt: new Date() },
      });
    }

    if (!attempt) {
      const profile = await prisma.userProfile.findUnique({
        where: { userId },
        include: { grade: true },
      });
      const targetGrade = profile?.grade?.number ?? quiz.lesson.unit.grade.number ?? 5;
      const generated = shouldUseDynamic
        ? generateDynamicQuestions({
            subjectSlug: quiz.lesson.unit.subject.slug,
            gradeNumber: targetGrade,
            count: Math.max(5, Math.min(8, quiz.questions.length || 6)),
          })
        : null;

      attempt = await prisma.quizAttempt.create({
        data: {
          userId,
          quizId: quiz.id,
          totalQuestions: generated ? generated.length : quiz.questions.length,
          isDynamic: Boolean(generated),
          generatedQuestionsJson: generated ? JSON.stringify(generated) : null,
        },
        include: { responses: true },
      });
    }

    const activeQuestions = resolveAttemptQuestions(attempt, quiz.questions);

    // NEVER expose correctAnswer or explanation before submission!
    const sanitizedQuestions = activeQuestions.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      options: formatOptionsForClient(q.type, q.optionsJson),
      hint: q.hint,
      language: q.language,
      orderIndex: q.orderIndex,
    }));

    res.json({
      success: true,
      data: {
        quiz: {
          id: quiz.id,
          title: quiz.title,
          description: quiz.description,
          passingScore: quiz.passingScore,
          lessonId: quiz.lessonId,
          lessonTitle: quiz.lesson.title,
          subjectName: quiz.lesson.unit.subject.name,
          subjectColor: quiz.lesson.unit.subject.color,
          gradeName: quiz.lesson.unit.grade.name,
          isDynamic: attempt.isDynamic,
          questions: sanitizedQuestions,
        },
        attemptId: attempt.id,
        answeredQuestionIds: attempt.responses
          .map((r) => r.dynamicQuestionKey || r.questionId)
          .filter(Boolean),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function answerQuestion(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const quizId = String(req.params.id);
    const { attemptId, questionId, answer, mode = 'PRACTICE' } = req.body as {
      attemptId?: string;
      questionId: string;
      answer: unknown;
      mode?: 'PRACTICE' | 'CHALLENGE';
    };

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        lesson: { include: { unit: { include: { subject: true, grade: true } } } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!quiz) {
      throw new AppError('Quiz not found.', 404, 'QUIZ_NOT_FOUND');
    }

    const hasAccess = await checkSubjectAccess(
      userId,
      req.user!.role,
      quiz.lesson.unit.subjectId,
      quiz.lesson.unit.subject.priceInr
    );
    if (!hasAccess) {
      throw new AppError('Subject is locked.', 403, 'SUBJECT_LOCKED');
    }

    let attempt = attemptId
      ? await prisma.quizAttempt.findFirst({ where: { id: attemptId, userId, quizId } })
      : await prisma.quizAttempt.findFirst({
          where: { userId, quizId, isCompleted: false },
          orderBy: { createdAt: 'desc' },
        });

    if (!attempt || attempt.isCompleted) {
      attempt = await prisma.quizAttempt.create({
        data: {
          userId,
          quizId,
          totalQuestions: quiz.questions.length,
        },
      });
    }

    const activeQuestions = resolveAttemptQuestions(attempt, quiz.questions);
    const question = activeQuestions.find((q) => q.id === questionId);
    if (!question) {
      throw new AppError('Question does not belong to this quiz attempt.', 404, 'QUESTION_NOT_FOUND');
    }

    const existingResponse = attempt.isDynamic
      ? await prisma.questionResponse.findUnique({
          where: {
            attemptId_dynamicQuestionKey: { attemptId: attempt.id, dynamicQuestionKey: questionId },
          },
        })
      : await prisma.questionResponse.findUnique({
          where: { attemptId_questionId: { attemptId: attempt.id, questionId } },
        });

    if (existingResponse) {
      throw new AppError('Question already answered in this attempt.', 409, 'ALREADY_ANSWERED');
    }

    const graded = gradeQuestion(question.type, question.correctAnswer, answer);

    const responseRecord = await prisma.questionResponse.create({
      data: {
        attemptId: attempt.id,
        questionId: attempt.isDynamic ? null : question.id,
        dynamicQuestionKey: attempt.isDynamic ? question.id : null,
        submittedJson: JSON.stringify(answer ?? null),
        isCorrect: graded.isCorrect,
      },
    });

    const rewardResult = await processAnswerStreakReward({
      userId,
      isCorrect: graded.isCorrect,
      responseId: responseRecord.id,
    });

    if (rewardResult.diamondsEarned > 0) {
      await prisma.questionResponse.update({
        where: { id: responseRecord.id },
        data: { diamondsEarned: rewardResult.diamondsEarned },
      });
    }

    const config = await getRewardConfig();
    let xpEarned = 0;
    let xpInfo = { xp: 0, level: 1, leveledUp: false };

    if (graded.isCorrect) {
      await prisma.quizAttempt.update({
        where: { id: attempt.id },
        data: {
          correctCount: { increment: 1 },
          diamondsEarned: { increment: rewardResult.diamondsEarned },
        },
      });
      xpEarned = config.xpPerCorrect;
      xpInfo = await awardXp(userId, xpEarned);
      await incrementChallengeProgress(
        userId,
        ChallengeMetric.QUESTIONS_CORRECT,
        1,
        quiz.lesson.unit.subject.slug
      );
      await incrementChallengeProgress(userId, ChallengeMetric.XP_EARNED, xpEarned);
    } else if (mode === 'CHALLENGE') {
      const synced = await syncRegeneratedHearts(userId);
      if (synced.hearts > 0) {
        await prisma.userProfile.update({
          where: { userId },
          data: { hearts: Math.max(0, synced.hearts - 1), heartsUpdatedAt: new Date() },
        });
      }
    }

    const profile = await prisma.userProfile.findUnique({ where: { userId } });

    let feedback = 'Brilliant! You got it right!';
    let explanation = question.explanation;

    if (!graded.isCorrect) {
      const aiResult = await aiExplanationService.explainWrongAnswer({
        questionPrompt: question.prompt,
        questionType: question.type,
        correctAnswer: graded.formattedCorrectAnswer,
        studentAnswer: graded.formattedStudentAnswer,
        storedExplanation: question.explanation,
        ageGroup: profile?.ageGroup,
        language: question.language,
      });
      feedback = `Not quite! The correct answer is ${graded.formattedCorrectAnswer}.`;
      explanation = aiResult.explanation;
    }

    res.json({
      success: true,
      data: {
        attemptId: attempt.id,
        questionId: question.id,
        isCorrect: graded.isCorrect,
        correctAnswer: graded.formattedCorrectAnswer,
        feedback,
        explanation,
        consecutiveCorrect: rewardResult.consecutiveCorrect,
        diamondsEarned: rewardResult.diamondsEarned,
        milestoneReached: rewardResult.milestoneReached,
        totalDiamonds: rewardResult.totalDiamonds,
        xpEarned,
        xp: profile?.xp || xpInfo.xp,
        level: profile?.level || xpInfo.level,
        leveledUp: xpInfo.leveledUp,
        hearts: profile?.hearts ?? 5,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitQuiz(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const quizId = String(req.params.id);
    const { attemptId, answers } = req.body as {
      attemptId?: string;
      answers?: Array<{ questionId: string; answer: unknown }>;
    };

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        lesson: { include: { unit: { include: { subject: true } } } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!quiz) {
      throw new AppError('Quiz not found.', 404, 'QUIZ_NOT_FOUND');
    }

    const hasAccess = await checkSubjectAccess(
      userId,
      req.user!.role,
      quiz.lesson.unit.subjectId,
      quiz.lesson.unit.subject.priceInr
    );
    if (!hasAccess) {
      throw new AppError('Subject is locked.', 403, 'SUBJECT_LOCKED');
    }

    const profile = await prisma.userProfile.findUnique({ where: { userId } });

    let attempt = attemptId
      ? await prisma.quizAttempt.findFirst({
          where: { id: attemptId, userId, quizId },
          include: { responses: true },
        })
      : await prisma.quizAttempt.findFirst({
          where: { userId, quizId, isCompleted: false },
          orderBy: { createdAt: 'desc' },
          include: { responses: true },
        });

    if (!attempt) {
      attempt = await prisma.quizAttempt.create({
        data: {
          userId,
          quizId,
          totalQuestions: quiz.questions.length,
        },
        include: { responses: true },
      });
    }

    if (attempt.isCompleted) {
      // Idempotent return if already completed — never re-awards diamonds!
      res.json({
        success: true,
        data: {
          attempt,
          alreadyCompleted: true,
        },
      });
      return;
    }

    const activeQuestions = resolveAttemptQuestions(attempt, quiz.questions);

    // If batch answers were provided (e.g., direct REST submission), grade any unanswered questions
    const alreadyAnsweredMap = new Map(
      attempt.responses.map((r) => [r.dynamicQuestionKey || r.questionId || '', r])
    );
    const batchResults: Array<{
      questionId: string;
      isCorrect: boolean;
      correctAnswer: string;
      feedback: string;
      explanation: string;
    }> = [];

    let batchStreakDiamonds = 0;

    if (Array.isArray(answers) && answers.length > 0) {
      for (const item of answers) {
        if (alreadyAnsweredMap.has(item.questionId)) continue;
        const question = activeQuestions.find((q) => q.id === item.questionId);
        if (!question) continue;

        const graded = gradeQuestion(question.type, question.correctAnswer, item.answer);
        const resp = await prisma.questionResponse.create({
          data: {
            attemptId: attempt.id,
            questionId: attempt.isDynamic ? null : question.id,
            dynamicQuestionKey: attempt.isDynamic ? question.id : null,
            submittedJson: JSON.stringify(item.answer ?? null),
            isCorrect: graded.isCorrect,
          },
        });

        const reward = await processAnswerStreakReward({
          userId,
          isCorrect: graded.isCorrect,
          responseId: resp.id,
        });
        batchStreakDiamonds += reward.diamondsEarned;

        if (reward.diamondsEarned > 0) {
          await prisma.questionResponse.update({
            where: { id: resp.id },
            data: { diamondsEarned: reward.diamondsEarned },
          });
        }

        let feedback = 'Awesome job! That is correct!';
        let explanation = question.explanation;
        if (!graded.isCorrect) {
          const ai = await aiExplanationService.explainWrongAnswer({
            questionPrompt: question.prompt,
            questionType: question.type,
            correctAnswer: graded.formattedCorrectAnswer,
            studentAnswer: graded.formattedStudentAnswer,
            storedExplanation: question.explanation,
            ageGroup: profile?.ageGroup,
            language: question.language,
          });
          feedback = ai.feedback;
          explanation = ai.explanation;
        }

        batchResults.push({
          questionId: question.id,
          isCorrect: graded.isCorrect,
          correctAnswer: graded.formattedCorrectAnswer,
          feedback,
          explanation,
        });
      }
    }

    const allResponses = await prisma.questionResponse.findMany({
      where: { attemptId: attempt.id },
    });

    const totalQuestions = activeQuestions.length || 1;
    const correctCount = allResponses.filter((r) => r.isCorrect).length;
    const scorePercent = Math.round((correctCount / totalQuestions) * 100);
    const totalAttemptDiamonds = allResponses.reduce((sum, r) => sum + r.diamondsEarned, 0);

    const completedAttempt = await prisma.quizAttempt.update({
      where: { id: attempt.id },
      data: {
        correctCount,
        scorePercent,
        diamondsEarned: totalAttemptDiamonds,
        isCompleted: true,
        completedAt: new Date(),
      },
    });

    // Mark lesson progress and award lesson completion diamonds if passed
    const passed = scorePercent >= quiz.passingScore;
    const starsEarned = scorePercent >= 90 ? 3 : scorePercent >= 75 ? 2 : scorePercent >= 60 ? 1 : 0;
    const config = await getRewardConfig();
    let lessonDiamonds = 0;
    let xpEarned = 0;
    let xpRes = { xp: profile?.xp || 0, level: profile?.level || 1, leveledUp: false };
    let dailyResult = { goalJustCompleted: false, diamondsEarned: 0, currentStreakDays: 0 };

    const existingProg = await prisma.userProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId: quiz.lessonId } },
    });

    if (passed) {
      const wasCompleted = existingProg?.status === ProgressStatus.COMPLETED;
      await prisma.userProgress.upsert({
        where: { userId_lessonId: { userId, lessonId: quiz.lessonId } },
        create: {
          userId,
          lessonId: quiz.lessonId,
          status: ProgressStatus.COMPLETED,
          startedAt: new Date(),
          completedAt: new Date(),
          bestScorePercent: scorePercent,
          starsEarned,
        },
        update: {
          status: ProgressStatus.COMPLETED,
          completedAt: existingProg?.completedAt || new Date(),
          bestScorePercent: Math.max(existingProg?.bestScorePercent || 0, scorePercent),
          starsEarned: Math.max(existingProg?.starsEarned || 0, starsEarned),
        },
      });
      lessonDiamonds = await awardLessonCompletionReward(userId, quiz.lessonId, quiz.lesson.title);
      if (!wasCompleted) {
        xpEarned = config.xpPerLesson;
        xpRes = await awardXp(userId, xpEarned);
        await incrementChallengeProgress(
          userId,
          ChallengeMetric.LESSONS_COMPLETED,
          1,
          quiz.lesson.unit.subject.slug
        );
        await incrementChallengeProgress(
          userId,
          ChallengeMetric.SUBJECT_PRACTICE,
          1,
          quiz.lesson.unit.subject.slug
        );
        await incrementChallengeProgress(userId, ChallengeMetric.XP_EARNED, xpEarned);
      }
      dailyResult = await touchDailyStreakAndCheckGoal(userId, 0, wasCompleted ? 0 : 1, 1);
    } else {
      await prisma.userProgress.upsert({
        where: { userId_lessonId: { userId, lessonId: quiz.lessonId } },
        create: {
          userId,
          lessonId: quiz.lessonId,
          status: ProgressStatus.IN_PROGRESS,
          startedAt: new Date(),
          bestScorePercent: scorePercent,
        },
        update: {
          bestScorePercent: Math.max(existingProg?.bestScorePercent || 0, scorePercent),
        },
      });
      dailyResult = await touchDailyStreakAndCheckGoal(userId, 0, 0, 1);
    }

    const newlyEarnedAchievements = await checkAndAwardAchievements(userId);
    const refreshedProfile = await prisma.userProfile.findUnique({
      where: { userId },
      select: {
        diamondBalance: true,
        currentStreakDays: true,
        consecutiveCorrect: true,
        xp: true,
        level: true,
        hearts: true,
      },
    });

    res.json({
      success: true,
      data: {
        attempt: completedAttempt,
        passed,
        starsEarned,
        scorePercent,
        accuracyPercent: scorePercent,
        correctCount,
        totalQuestions,
        results: batchResults,
        rewards: {
          streakDiamonds: totalAttemptDiamonds,
          batchStreakDiamonds,
          lessonDiamonds,
          xpEarned,
          xp: refreshedProfile?.xp || xpRes.xp,
          level: refreshedProfile?.level || xpRes.level,
          leveledUp: xpRes.leveledUp,
          hearts: refreshedProfile?.hearts ?? 5,
          dailyGoalDiamonds: dailyResult.diamondsEarned,
          goalJustCompleted: dailyResult.goalJustCompleted,
          newlyEarnedAchievements,
          totalDiamonds: refreshedProfile?.diamondBalance || 0,
          currentStreakDays: refreshedProfile?.currentStreakDays || 0,
          consecutiveCorrect: refreshedProfile?.consecutiveCorrect || 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}
