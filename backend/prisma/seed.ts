import { PrismaClient, AgeGroup, Gender, LessonType, QuestionType, UserRole, ProgressStatus, PurchaseStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { runV2UpgradeSeed } from './seed_v2';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'sesa1234';

function getOrdinalName(n: number): string {
  if (n === 1) return '1st Standard';
  if (n === 2) return '2nd Standard';
  if (n === 3) return '3rd Standard';
  return `${n}th Standard`;
}

function getAgeGroupForGrade(n: number): AgeGroup {
  if (n <= 3) return AgeGroup.EARLY_PRIMARY;
  if (n <= 6) return AgeGroup.UPPER_PRIMARY;
  if (n <= 9) return AgeGroup.MIDDLE_SCHOOL;
  return AgeGroup.HIGH_SCHOOL;
}

interface QuestionSeed {
  type: QuestionType;
  prompt: string;
  options?: unknown;
  correctAnswer: unknown;
  explanation: string;
  hint?: string;
  language?: string;
}

interface LessonSeed {
  title: string;
  chapterName: string;
  description: string;
  lessonType: LessonType;
  estimatedMinutes: number;
  contentCards: Array<{ title: string; body: string; example?: string; tip?: string }>;
  questions: QuestionSeed[];
}

async function createUnitWithLessons(
  subjectId: string,
  gradeId: string,
  unitData: { title: string; description: string; orderIndex: number; color: string },
  lessons: LessonSeed[]
) {
  const unit = await prisma.unit.create({
    data: {
      subjectId,
      gradeId,
      title: unitData.title,
      description: unitData.description,
      orderIndex: unitData.orderIndex,
      color: unitData.color,
    },
  });

  for (let i = 0; i < lessons.length; i++) {
    const l = lessons[i];
    const lesson = await prisma.lesson.create({
      data: {
        unitId: unit.id,
        title: l.title,
        chapterName: l.chapterName,
        description: l.description,
        lessonType: l.lessonType,
        orderIndex: i + 1,
        estimatedMinutes: l.estimatedMinutes,
        contentJson: JSON.stringify(l.contentCards),
      },
    });

    const quiz = await prisma.quiz.create({
      data: {
        lessonId: lesson.id,
        title: `${l.title} Challenge`,
        description: `Check your understanding of ${l.title}`,
        passingScore: 60,
      },
    });

    for (let qIdx = 0; qIdx < l.questions.length; qIdx++) {
      const q = l.questions[qIdx];
      await prisma.question.create({
        data: {
          quizId: quiz.id,
          type: q.type,
          prompt: q.prompt,
          optionsJson: q.options !== undefined ? JSON.stringify(q.options) : null,
          correctAnswer: typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer),
          explanation: q.explanation,
          hint: q.hint,
          language: q.language || 'en',
          orderIndex: qIdx + 1,
        },
      });
    }
  }

  return unit;
}

async function main() {
  console.log('Seeding SESA database...');

  // Clean existing curriculum & users for deterministic idempotent seeding
  await prisma.questionResponse.deleteMany();
  await prisma.quizAttempt.deleteMany();
  await prisma.question.deleteMany();
  await prisma.quiz.deleteMany();
  await prisma.userProgress.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.unit.deleteMany();
  await prisma.diamondTransaction.deleteMany();
  await prisma.dailyLearningActivity.deleteMany();
  await prisma.userAchievement.deleteMany();
  await prisma.achievement.deleteMany();
  await prisma.subjectPurchase.deleteMany();
  await prisma.userSubject.deleteMany();
  await prisma.teacherStudent.deleteMany();
  await prisma.parentChildLink.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.grade.deleteMany();
  await prisma.rewardConfig.deleteMany();

  // 1. Reward Config
  await prisma.rewardConfig.create({
    data: {
      id: 'default',
      streak5Diamonds: 10,
      streak10Diamonds: 20,
      lessonDiamonds: 5,
      dailyGoalDiamonds: 10,
    },
  });

  // 2. Grades 1st to 12th Standard
  const gradesMap = new Map<number, string>();
  for (let n = 1; n <= 12; n++) {
    const g = await prisma.grade.create({
      data: {
        number: n,
        name: getOrdinalName(n),
        ageGroup: getAgeGroupForGrade(n),
      },
    });
    gradesMap.set(n, g.id);
  }

  // 3. Subjects
  const subjectsData = [
    {
      slug: 'mathematics',
      name: 'Mathematics',
      description: 'Numbers, mental math, geometry, fractions, and fun puzzles.',
      icon: 'Calculator',
      color: '#22C55E',
      priceInr: 0,
      sortOrder: 1,
    },
    {
      slug: 'english',
      name: 'English',
      description: 'Grammar, vocabulary, reading comprehension, and creative sentences.',
      icon: 'BookOpen',
      color: '#0EA5E9',
      priceInr: 0,
      sortOrder: 2,
    },
    {
      slug: 'tamil',
      name: 'Tamil',
      description: 'தமிழ் எழுத்துக்கள், சொற்கள், வாக்கியங்கள் மற்றும் இலக்கணம்.',
      icon: 'Languages',
      color: '#F59E0B',
      priceInr: 5,
      sortOrder: 3,
    },
    {
      slug: 'hindi',
      name: 'Hindi',
      description: 'हिन्दी वर्णमाला, शब्द ज्ञान, और सरल व्याकरण अभ्यास।',
      icon: 'Sparkles',
      color: '#8B5CF6',
      priceInr: 5,
      sortOrder: 4,
    },
    {
      slug: 'science',
      name: 'Science',
      description: 'Explore plants, space, matter, energy, and everyday discoveries.',
      icon: 'FlaskConical',
      color: '#14B8A6',
      priceInr: 10,
      sortOrder: 5,
    },
    {
      slug: 'social-science',
      name: 'Social Science',
      description: 'History, geography, communities, maps, and civic life.',
      icon: 'Globe2',
      color: '#F43F5E',
      priceInr: 0,
      sortOrder: 6,
    },
  ];

  const subjectMap = new Map<string, string>();
  for (const s of subjectsData) {
    const created = await prisma.subject.create({ data: s });
    subjectMap.set(s.slug, created.id);
  }

  // 4. Achievements
  const achievementsData = [
    {
      code: 'FIRST_LESSON',
      title: 'First Step Explorer',
      description: 'Complete your very first SESA lesson.',
      icon: 'Rocket',
      badgeColor: '#22C55E',
      diamondReward: 5,
    },
    {
      code: 'FIVE_LESSONS',
      title: 'High Five Scholar',
      description: 'Complete 5 lessons across your subjects.',
      icon: 'Trophy',
      badgeColor: '#0EA5E9',
      diamondReward: 15,
    },
    {
      code: 'PERFECT_QUIZ',
      title: 'Sharp Mind 100%',
      description: 'Score 100% accuracy on any quiz.',
      icon: 'Star',
      badgeColor: '#F59E0B',
      diamondReward: 10,
    },
    {
      code: 'STREAK_3',
      title: 'Steady Learner',
      description: 'Build a 3-day learning streak.',
      icon: 'Flame',
      badgeColor: '#F43F5E',
      diamondReward: 10,
    },
    {
      code: 'DIAMOND_50',
      title: 'Diamond Collector',
      description: 'Collect 50 or more SESA diamonds.',
      icon: 'Gem',
      badgeColor: '#8B5CF6',
      diamondReward: 10,
    },
  ];

  for (const a of achievementsData) {
    await prisma.achievement.create({ data: a });
  }

  const g3 = gradesMap.get(3)!;
  const g5 = gradesMap.get(5)!;
  const mathId = subjectMap.get('mathematics')!;
  const engId = subjectMap.get('english')!;
  const tamilId = subjectMap.get('tamil')!;
  const hindiId = subjectMap.get('hindi')!;
  const sciId = subjectMap.get('science')!;
  const socId = subjectMap.get('social-science')!;

  // 5. Rich Curriculum for 3rd Standard
  await createUnitWithLessons(
    mathId,
    g3,
    {
      title: 'Unit 1: Multiplication Magic',
      description: 'Learn times tables and smart mental multiplication tricks.',
      orderIndex: 1,
      color: '#22C55E',
    },
    [
      {
        title: 'Smart Multiplication Tricks',
        chapterName: 'Chapter 1: Breaking Numbers Apart',
        description: 'Break bigger numbers into tens and ones to multiply fast in your head!',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 5,
        contentCards: [
          {
            title: 'Multiply by Breaking Tens & Ones',
            body: 'To multiply a 2-digit number by a 1-digit number, split it into tens and ones!',
            example: '24 × 9 = (20 × 9) + (4 × 9) = 180 + 36 = 216',
            tip: 'Always multiply the tens part first, then add the ones part!',
          },
          {
            title: 'Check with Grouping',
            body: 'Multiplication is repeated addition. 6 × 4 means 6 groups of 4 (4 + 4 + 4 + 4 + 4 + 4 = 24).',
            example: '15 × 3 = (10 × 3) + (5 × 3) = 30 + 15 = 45',
            tip: 'Practice with numbers around you like pencil boxes or fruit baskets!',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'What is 24 × 9?',
            options: ['196', '216', '236', '246'],
            correctAnswer: '216',
            explanation:
              '24 × 9 means 24 groups of 9.\n20 × 9 = 180\n4 × 9 = 36\n180 + 36 = 216\nTherefore, 24 × 9 = 216.',
            hint: 'Split 24 into 20 and 4, then multiply each by 9.',
          },
          {
            type: QuestionType.NUMERIC,
            prompt: 'Calculate 15 × 4 =',
            correctAnswer: '60',
            explanation: 'Split 15 into 10 + 5. 10 × 4 = 40 and 5 × 4 = 20. Adding them gives 40 + 20 = 60.',
            hint: 'Think of four 15-minute quarters in an hour!',
          },
          {
            type: QuestionType.TRUE_FALSE,
            prompt: '7 × 8 is equal to 56.',
            options: ['True', 'False'],
            correctAnswer: 'true',
            explanation: 'Yes! 7 groups of 8 equal 56 (7 × 8 = 56).',
          },
          {
            type: QuestionType.FILL_IN_THE_BLANK,
            prompt: '12 × ___ = 48',
            correctAnswer: ['4', 'four'],
            explanation: '12 + 12 + 12 + 12 = 48, so 4 groups of 12 make 48.',
            hint: 'Count by 12s: 12, 24, 36, ...',
          },
          {
            type: QuestionType.MATCH_FOLLOWING,
            prompt: 'Match each multiplication expression to its answer:',
            options: {
              '6 × 5': '30',
              '9 × 4': '36',
              '8 × 3': '24',
            },
            correctAnswer: {
              '6 × 5': '30',
              '9 × 4': '36',
              '8 × 3': '24',
            },
            explanation: '6 × 5 = 30, 9 × 4 = 36, and 8 × 3 = 24.',
          },
        ],
      },
      {
        title: 'Place Value & Addition',
        chapterName: 'Chapter 2: Hundreds, Tens, and Ones',
        description: 'Understand 3-digit numbers and quick addition.',
        lessonType: LessonType.PRACTICE,
        estimatedMinutes: 5,
        contentCards: [
          {
            title: 'Hundreds, Tens, and Ones',
            body: 'In 345, the 3 stands for 300 (hundreds), 4 stands for 40 (tens), and 5 stands for 5 (ones).',
            example: '345 = 300 + 40 + 5',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'What is the place value of 7 in 472?',
            options: ['7', '70', '700', '47'],
            correctAnswer: '70',
            explanation: 'In 472, 7 is in the tens place, so its value is 7 × 10 = 70.',
          },
          {
            type: QuestionType.NUMERIC,
            prompt: 'What is 250 + 125?',
            correctAnswer: '375',
            explanation: 'Add hundreds: 200 + 100 = 300. Add tens and ones: 50 + 25 = 75. Total = 375.',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    engId,
    g3,
    {
      title: 'Unit 1: Nouns & Friendly Sentences',
      description: 'Identify naming words and build clear sentences.',
      orderIndex: 1,
      color: '#0EA5E9',
    },
    [
      {
        title: 'Naming Words (Nouns)',
        chapterName: 'Chapter 1: People, Places & Things',
        description: 'Spot nouns in everyday stories.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 5,
        contentCards: [
          {
            title: 'What is a Noun?',
            body: 'A noun is a naming word for a person, place, animal, or thing.',
            example: 'Maya (person), school (place), elephant (animal), pencil (thing).',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'Which word in "The clever fox jumped" is a noun?',
            options: ['The', 'clever', 'fox', 'jumped'],
            correctAnswer: 'fox',
            explanation: '"Fox" is the name of an animal, so it is a noun! "Clever" describes the fox, and "jumped" is an action.',
          },
          {
            type: QuestionType.BASIC_TYPING,
            prompt: 'Type the plural form of the word "book":',
            correctAnswer: ['books'],
            explanation: 'Most nouns form their plural by adding -s at the end: book → books.',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    tamilId,
    g3,
    {
      title: 'அலகு 1: அடிப்படைத் தமிழ் சொற்கள் (Basic Tamil Words)',
      description: 'அன்றாடத் தமிழ் சொற்களையும் வாழ்த்துகளையும் கற்போம்.',
      orderIndex: 1,
      color: '#F59E0B',
    },
    [
      {
        title: 'வாழ்த்துகளும் இயற்கைச் சொற்களும்',
        chapterName: 'பாடம் 1: வணக்கம் & இயற்கை',
        description: 'Learn common Tamil greetings and nature words.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 6,
        contentCards: [
          {
            title: 'வணக்கம் (Vanakkam)',
            body: '"வணக்கம்" means Hello / Greetings in Tamil. "நன்றி" means Thank you.',
            example: 'வணக்கம் நண்பா! (Hello friend!) — நன்றி! (Thank you!)',
          },
          {
            title: 'இயற்கை சொற்கள் (Nature Words)',
            body: 'மரம் (Tree), பூ (Flower), நிலா (Moon), நீர் (Water).',
            example: 'மரம் நமக்கு நிழல் தரும். (Trees give us shade.)',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'தமிழில் "Thank you" என்பதற்கான சொல் எது?',
            options: ['வணக்கம்', 'நன்றி', 'மரம்', 'நிலா'],
            correctAnswer: 'நன்றி',
            explanation: '"நன்றி" (Nandri) என்றால் Thank you. "வணக்கம்" என்றால் Hello/Greetings.',
            language: 'ta',
          },
          {
            type: QuestionType.BASIC_TYPING,
            prompt: 'Type the Tamil word for "Tree" (மரம்):',
            correctAnswer: ['மரம்'],
            explanation: 'மரம் (Maram) means Tree in Tamil.',
            language: 'ta',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    hindiId,
    g3,
    {
      title: 'इकाई 1: सरल हिन्दी शब्द (Simple Hindi Words)',
      description: 'रोज़मर्रा के हिन्दी शब्द और अभिवादन सीखें।',
      orderIndex: 1,
      color: '#8B5CF6',
    },
    [
      {
        title: 'अभिवादन और दैनिक शब्द',
        chapterName: 'अध्याय 1: नमस्ते और किताब',
        description: 'Learn everyday Hindi greetings and objects.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 6,
        contentCards: [
          {
            title: 'नमस्ते और धन्यवाद',
            body: '"नमस्ते" (Namaste) means Hello. "धन्यवाद" (Dhanyavaad) means Thank you.',
            example: 'नमस्ते! आप कैसे हैं? (Hello! How are you?)',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'हिन्दी में "Book" को क्या कहते हैं?',
            options: ['पानी', 'किताब', 'पेड़', 'सूरज'],
            correctAnswer: 'किताब',
            explanation: '"किताब" (Kitaab) का अर्थ Book होता है। पानी = Water, पेड़ = Tree.',
            language: 'hi',
          },
          {
            type: QuestionType.BASIC_TYPING,
            prompt: 'Type the Hindi greeting word "नमस्ते":',
            correctAnswer: ['नमस्ते'],
            explanation: 'नमस्ते (Namaste) एक आदरपूर्ण अभिवादन है।',
            language: 'hi',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    sciId,
    g3,
    {
      title: 'Unit 1: Living World Around Us',
      description: 'Discover how plants grow and why animals need habitats.',
      orderIndex: 1,
      color: '#14B8A6',
    },
    [
      {
        title: 'Parts of a Plant',
        chapterName: 'Chapter 1: Roots to Flowers',
        description: 'Explore what roots, stems, and leaves do.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 5,
        contentCards: [
          {
            title: 'Green Leaves Make Food',
            body: 'Leaves use sunlight, water, and air to make food for the plant!',
            example: 'Roots drink water from soil, and the stem carries it up to the leaves.',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'Which part of the plant absorbs water from the soil?',
            options: ['Flower', 'Leaf', 'Root', 'Seed'],
            correctAnswer: 'Root',
            explanation: 'Roots grow underground and absorb water and minerals from the soil for the whole plant.',
          },
          {
            type: QuestionType.TRUE_FALSE,
            prompt: 'Plants need sunlight to make their food.',
            options: ['True', 'False'],
            correctAnswer: 'true',
            explanation: 'True! Plants use sunlight in a process called photosynthesis to prepare food in their leaves.',
          },
        ],
      },
    ]
  );

  // 6. Rich Curriculum for 5th Standard (Student Demo Default!)
  const unit5Math = await createUnitWithLessons(
    mathId,
    g5,
    {
      title: 'Unit 1: Multiplication & Fractions Mastery',
      description: 'Master multi-digit multiplication, fractions, and mental calculation.',
      orderIndex: 1,
      color: '#22C55E',
    },
    [
      {
        title: 'Mental Multiplication Power',
        chapterName: 'Chapter 1: Distributive Tricks',
        description: 'Multiply two-digit numbers effortlessly using place-value splitting.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 6,
        contentCards: [
          {
            title: 'Split and Conquer',
            body: 'Any multiplication like 24 × 9 becomes super easy when you split 24 into 20 + 4.',
            example: '24 × 9 = (20 × 9) + (4 × 9) = 180 + 36 = 216',
            tip: 'You can also round 9 up to 10: (24 × 10) - 24 = 240 - 24 = 216!',
          },
          {
            title: 'Area Model Thinking',
            body: 'Imagine a rectangle 24 units wide and 9 units tall split into two smaller rectangles: 20 × 9 and 4 × 9.',
            example: 'Total area = 180 + 36 = 216 square units.',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'What is 24 × 9?',
            options: ['196', '216', '236', '246'],
            correctAnswer: '216',
            explanation:
              '24 × 9 means 24 groups of 9.\n20 × 9 = 180\n4 × 9 = 36\n180 + 36 = 216\nTherefore, 24 × 9 = 216.',
            hint: 'Try 20 × 9 first, then add 4 × 9!',
          },
          {
            type: QuestionType.NUMERIC,
            prompt: 'What is 35 × 6?',
            correctAnswer: '210',
            explanation: '30 × 6 = 180 and 5 × 6 = 30. Adding them together gives 180 + 30 = 210.',
          },
          {
            type: QuestionType.TRUE_FALSE,
            prompt: '18 × 5 equals 90.',
            options: ['True', 'False'],
            correctAnswer: 'true',
            explanation: '10 × 5 = 50 and 8 × 5 = 40. 50 + 40 = 90, so it is True!',
          },
          {
            type: QuestionType.FILL_IN_THE_BLANK,
            prompt: 'Half of 150 is ___.',
            correctAnswer: ['75'],
            explanation: '150 divided by 2 is 75 because 75 + 75 = 150.',
          },
          {
            type: QuestionType.MATCH_FOLLOWING,
            prompt: 'Match each fraction to its equivalent decimal or percentage:',
            options: {
              '1/2': '50%',
              '1/4': '25%',
              '3/4': '75%',
            },
            correctAnswer: {
              '1/2': '50%',
              '1/4': '25%',
              '3/4': '75%',
            },
            explanation: '1/2 = 50 out of 100 (50%), 1/4 = 25%, and 3/4 = 75%.',
          },
          {
            type: QuestionType.BASIC_TYPING,
            prompt: 'Type the word name for the shape with 4 equal sides and 4 right angles:',
            correctAnswer: ['square'],
            explanation: 'A square has 4 equal sides and 4 right (90-degree) angles.',
          },
        ],
      },
      {
        title: 'Fractions in Daily Life',
        chapterName: 'Chapter 2: Equal Parts',
        description: 'Compare, add, and visualize simple fractions with pizza slices.',
        lessonType: LessonType.PRACTICE,
        estimatedMinutes: 7,
        contentCards: [
          {
            title: 'Numerator and Denominator',
            body: 'In 3/4, the bottom number (4) tells total equal parts, and the top number (3) tells how many parts we have.',
            example: 'If a pizza has 8 slices and you eat 3, you ate 3/8 of the pizza.',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'If you eat 2 slices out of an 8-slice pizza, what fraction did you eat?',
            options: ['2/8 (or 1/4)', '6/8', '8/2', '1/2'],
            correctAnswer: '2/8 (or 1/4)',
            explanation: '2 out of 8 equal slices is 2/8, which simplifies to 1/4.',
          },
          {
            type: QuestionType.NUMERIC,
            prompt: 'What is 3/5 + 1/5? Write the numerator (top number) over 5:',
            correctAnswer: '4',
            explanation: 'When denominators are the same, just add the numerators: 3 + 1 = 4, giving 4/5.',
          },
        ],
      },
      {
        title: 'Unit 1 Final Math Quest',
        chapterName: 'Final Assessment',
        description: 'Prove your mastery of multiplication and fractions!',
        lessonType: LessonType.FINAL_ASSESSMENT,
        estimatedMinutes: 8,
        contentCards: [
          {
            title: 'Ready for the Final Quest?',
            body: 'Review: Split numbers into tens and ones to multiply quickly, and match denominators when adding fractions.',
          },
        ],
        questions: [
          {
            type: QuestionType.NUMERIC,
            prompt: 'Solve: 42 × 4 =',
            correctAnswer: '168',
            explanation: '40 × 4 = 160 and 2 × 4 = 8. 160 + 8 = 168.',
          },
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'Which fraction is the largest?',
            options: ['1/4', '1/2', '1/8', '1/10'],
            correctAnswer: '1/2',
            explanation: 'When sharing 1 whole cake, cutting it into 2 pieces (1/2) gives bigger slices than cutting into 4, 8, or 10 pieces.',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    engId,
    g5,
    {
      title: 'Unit 1: Verbs, Tenses & Storytelling',
      description: 'Write vibrant sentences with accurate tenses and rich vocabulary.',
      orderIndex: 1,
      color: '#0EA5E9',
    },
    [
      {
        title: 'Action Verbs & Past Tense',
        chapterName: 'Chapter 1: Yesterday vs Today',
        description: 'Switch smoothly between present and past tense verbs.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 5,
        contentCards: [
          {
            title: 'Regular & Irregular Past Tense',
            body: 'Many verbs add -ed for the past (walk → walked), while irregular verbs change form (go → went, write → wrote).',
            example: 'Today I write a story. Yesterday I wrote a story.',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'Choose the correct past tense of "fly": "The bird ___ over the lake."',
            options: ['flied', 'flew', 'flying', 'flies'],
            correctAnswer: 'flew',
            explanation: '"Fly" is an irregular verb. Its past tense is "flew" (not "flied").',
          },
          {
            type: QuestionType.FILL_IN_THE_BLANK,
            prompt: 'Yesterday, Ananya ___ (write) a letter to her grandmother.',
            correctAnswer: ['wrote'],
            explanation: 'The past tense of "write" is "wrote".',
          },
          {
            type: QuestionType.TRUE_FALSE,
            prompt: 'In the sentence "She runs quickly", the word "quickly" is an adverb.',
            options: ['True', 'False'],
            correctAnswer: 'true',
            explanation: 'Yes! "Quickly" describes how she runs, so it is an adverb.',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    tamilId,
    g5,
    {
      title: 'அலகு 1: தமிழ் இலக்கணம் மற்றும் பழமொழிகள்',
      description: 'திணை, பால் மற்றும் தமிழ் சொல் வளத்தை அறிவோம்.',
      orderIndex: 1,
      color: '#F59E0B',
    },
    [
      {
        title: 'உயர்திணை & அஃறிணை',
        chapterName: 'பாடம் 1: திணை வகைகள்',
        description: 'Understand Thinai (High class & Non-personal class) in Tamil grammar.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 6,
        contentCards: [
          {
            title: 'திணை இரண்டு வகைப்படும்',
            body: 'மனிதர்களைக் குறிப்பது உயர்திணை (Uyartinai). விலங்குகள், பறவைகள், பொருட்களைக் குறிப்பது அஃறிணை (Ahrinai).',
            example: 'அம்மா, ஆசிரியர் -> உயர்திணை. சிங்கம், புத்தகம் -> அஃறிணை.',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: '"பறவை" என்பது எந்தத் திணை?',
            options: ['உயர்திணை', 'அஃறிணை', 'இரண்டும்', 'எதுவுமில்லை'],
            correctAnswer: 'அஃறிணை',
            explanation: 'பறவைகள் மற்றும் விலங்குகள் அஃறிணை (non-human class) பிரிவில் வரும்.',
            language: 'ta',
          },
          {
            type: QuestionType.BASIC_TYPING,
            prompt: 'தமிழில் "Water" என்பதற்கான சொல் "நீர்" எனத் தட்டச்சு செய்க:',
            correctAnswer: ['நீர்'],
            explanation: 'நீர் (Neer) என்றால் Water.',
            language: 'ta',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    hindiId,
    g5,
    {
      title: 'इकाई 1: संज्ञा और वाक्य रचना',
      description: 'संज्ञा के प्रकार और शुद्ध वाक्य बनाना सीखें।',
      orderIndex: 1,
      color: '#8B5CF6',
    },
    [
      {
        title: 'संज्ञा की पहचान (Nouns in Hindi)',
        chapterName: 'अध्याय 1: नाम वाले शब्द',
        description: 'Identify person, place, and thing nouns in Hindi sentences.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 6,
        contentCards: [
          {
            title: 'संज्ञा किसे कहते हैं?',
            body: 'किसी व्यक्ति, वस्तु, स्थान या भाव के नाम को संज्ञा कहते हैं।',
            example: 'राम, दिल्ली, मेज़, खुशी — ये सभी संज्ञा हैं।',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: '"हिमालय बहुत ऊँचा है।" इस वाक्य में संज्ञा शब्द कौन-सा है?',
            options: ['बहुत', 'ऊँचा', 'हिमालय', 'है'],
            correctAnswer: 'हिमालय',
            explanation: 'हिमालय एक प्रसिद्ध पर्वत का नाम है, इसलिए यह व्यक्तिवाचक संज्ञा है।',
            language: 'hi',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    sciId,
    g5,
    {
      title: 'Unit 1: Solar System & Energy',
      description: 'Journey through the planets and understand how energy transforms.',
      orderIndex: 1,
      color: '#14B8A6',
    },
    [
      {
        title: 'Our Solar System',
        chapterName: 'Chapter 1: Sun and Planets',
        description: 'Explore the 8 planets orbiting the Sun.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 6,
        contentCards: [
          {
            title: 'The Sun & Eight Planets',
            body: 'Eight planets orbit the Sun: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, and Neptune.',
            example: 'Jupiter is the largest planet, while Mars is known as the Red Planet.',
            tip: 'Remember the order: My Very Educated Mother Just Served Us Nachos!',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'Which planet is known as the Red Planet?',
            options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
            correctAnswer: 'Mars',
            explanation: 'Mars looks reddish because its surface soil contains iron oxide (rust).',
          },
          {
            type: QuestionType.NUMERIC,
            prompt: 'How many major planets orbit the Sun in our solar system?',
            correctAnswer: '8',
            explanation: 'There are 8 major planets: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, and Neptune.',
          },
        ],
      },
    ]
  );

  await createUnitWithLessons(
    socId,
    g5,
    {
      title: 'Unit 1: Maps, Continents & Heritage',
      description: 'Read maps like an explorer and learn about our seven continents.',
      orderIndex: 1,
      color: '#F43F5E',
    },
    [
      {
        title: 'Continents and Oceans',
        chapterName: 'Chapter 1: Planet Earth',
        description: 'Discover the 7 continents and major oceans of our world.',
        lessonType: LessonType.LESSON,
        estimatedMinutes: 5,
        contentCards: [
          {
            title: 'Seven Continents',
            body: 'Earth has 7 continents: Asia, Africa, North America, South America, Antarctica, Europe, and Australia.',
            example: 'Asia is the largest continent by both area and population.',
          },
        ],
        questions: [
          {
            type: QuestionType.MULTIPLE_CHOICE,
            prompt: 'Which is the largest continent on Earth?',
            options: ['Africa', 'Europe', 'Asia', 'Australia'],
            correctAnswer: 'Asia',
            explanation: 'Asia is the largest continent on Earth, home to India and over half the world’s population.',
          },
        ],
      },
    ]
  );

  // 7. Starter lessons for remaining grades (1, 2, 4, 6..12) in Math & English so every grade works cleanly
  for (let gradeNum = 1; gradeNum <= 12; gradeNum++) {
    if (gradeNum === 3 || gradeNum === 5) continue;
    const gId = gradesMap.get(gradeNum)!;
    const gradeLabel = getOrdinalName(gradeNum);

    await createUnitWithLessons(
      mathId,
      gId,
      {
        title: `Unit 1: ${gradeLabel} Number Foundations`,
        description: `Core arithmetic and problem-solving for ${gradeLabel}.`,
        orderIndex: 1,
        color: '#22C55E',
      },
      [
        {
          title: `${gradeLabel} Math Warmup`,
          chapterName: 'Chapter 1: Core Concepts',
          description: `Practice essential math reasoning tailored for ${gradeLabel}.`,
          lessonType: LessonType.LESSON,
          estimatedMinutes: 5,
          contentCards: [
            {
              title: 'Step-by-Step Problem Solving',
              body: `Welcome to ${gradeLabel} Mathematics! Always read the problem carefully and break big steps into smaller ones.`,
              example: `${gradeNum * 5} + ${gradeNum * 3} = ${gradeNum * 8}`,
            },
          ],
          questions: [
            {
              type: QuestionType.NUMERIC,
              prompt: `What is ${gradeNum * 5} + ${gradeNum * 3}?`,
              correctAnswer: String(gradeNum * 8),
              explanation: `Adding ${gradeNum * 5} and ${gradeNum * 3} equals ${gradeNum * 8}.`,
            },
            {
              type: QuestionType.TRUE_FALSE,
              prompt: `Every even number is divisible by 2.`,
              options: ['True', 'False'],
              correctAnswer: 'true',
              explanation: 'By definition, an even integer is always divisible by 2 with zero remainder.',
            },
          ],
        },
      ]
    );

    await createUnitWithLessons(
      engId,
      gId,
      {
        title: `Unit 1: ${gradeLabel} Communication Skills`,
        description: `Build strong vocabulary and sentence structure for ${gradeLabel}.`,
        orderIndex: 1,
        color: '#0EA5E9',
      },
      [
        {
          title: `${gradeLabel} Grammar Focus`,
          chapterName: 'Chapter 1: Clear Sentences',
          description: 'Master parts of speech and clear expression.',
          lessonType: LessonType.LESSON,
          estimatedMinutes: 5,
          contentCards: [
            {
              title: 'Strong Sentences',
              body: 'A complete sentence always has a subject (who or what) and a predicate (what happens).',
              example: 'The curious student solved the puzzle.',
            },
          ],
          questions: [
            {
              type: QuestionType.MULTIPLE_CHOICE,
              prompt: 'Which sentence is punctuated correctly?',
              options: [
                'where is my notebook',
                'Where is my notebook?',
                'where is my notebook!',
                'Where is my notebook.',
              ],
              correctAnswer: 'Where is my notebook?',
              explanation: 'A question starts with a capital letter and ends with a question mark (?).',
            },
          ],
        },
      ]
    );
  }

  // 8. Seed Demo Users
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // Admin and teacher can edit what every student sees; give them a private password when one is set.
  const staffPasswordHash = process.env.STAFF_PASSWORD
    ? await bcrypt.hash(process.env.STAFF_PASSWORD, 10)
    : passwordHash;

  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@sesa.local',
      passwordHash: staffPasswordHash,
      fullName: 'SESA Administrator',
      role: UserRole.ADMIN,
      profile: {
        create: {
          avatarEmoji: '🛡️',
          avatarColor: '#8B5CF6',
          onboardingCompleted: true,
          isMinor: false,
          parentalConsent: true,
        },
      },
    },
  });

  const teacherUser = await prisma.user.create({
    data: {
      email: 'teacher@sesa.local',
      passwordHash: staffPasswordHash,
      fullName: 'Ms. Priya Sundaram',
      role: UserRole.TEACHER,
      profile: {
        create: {
          avatarEmoji: '👩‍🏫',
          avatarColor: '#0EA5E9',
          onboardingCompleted: true,
          isMinor: false,
          parentalConsent: true,
        },
      },
    },
  });

  const studentUser = await prisma.user.create({
    data: {
      email: 'student@sesa.local',
      passwordHash,
      fullName: 'Aarav Kumar',
      role: UserRole.STUDENT,
      profile: {
        create: {
          dateOfBirth: new Date('2015-07-14'),
          ageGroup: AgeGroup.UPPER_PRIMARY,
          gender: Gender.BOY,
          avatarEmoji: '🦊',
          avatarColor: '#22C55E',
          gradeId: g5,
          dailyGoalMinutes: 30,
          onboardingCompleted: true,
          diamondBalance: 15,
          currentStreakDays: 3,
          longestStreakDays: 5,
          consecutiveCorrect: 2,
          isMinor: true,
          parentalConsent: true,
          parentInviteCode: 'SESA-AARAV5',
        },
      },
    },
  });

  const parentUser = await prisma.user.create({
    data: {
      email: 'parent@sesa.local',
      passwordHash,
      fullName: 'Kavitha Kumar',
      role: UserRole.PARENT,
      profile: {
        create: {
          avatarEmoji: '🌟',
          avatarColor: '#F59E0B',
          onboardingCompleted: true,
          isMinor: false,
          parentalConsent: true,
        },
      },
    },
  });

  // Link student to teacher and parent
  await prisma.teacherStudent.create({
    data: {
      teacherId: teacherUser.id,
      studentId: studentUser.id,
    },
  });

  await prisma.parentChildLink.create({
    data: {
      parentId: parentUser.id,
      childId: studentUser.id,
      consentVerified: true,
    },
  });

  // Student selected subjects (Math, English, Science, Social Science) & demo purchase for Science
  await prisma.userSubject.createMany({
    data: [
      { userId: studentUser.id, subjectId: mathId },
      { userId: studentUser.id, subjectId: engId },
      { userId: studentUser.id, subjectId: sciId },
      { userId: studentUser.id, subjectId: socId },
    ],
  });

  await prisma.subjectPurchase.create({
    data: {
      userId: studentUser.id,
      subjectId: sciId,
      amountInr: 10,
      currency: 'INR',
      paymentProvider: 'DEMO',
      transactionRef: 'DEMO-SEED-SCI-001',
      status: PurchaseStatus.COMPLETED,
      isDemo: true,
    },
  });

  // Give student 1 completed lesson in 5th standard English + sample diamond history & activity
  const firstMathLesson = await prisma.lesson.findFirst({
    where: { unitId: unit5Math.id, orderIndex: 1 },
  });
  if (firstMathLesson) {
    // Keep 5th standard Math Lesson 1 AVAILABLE so student can immediately play the 24x9 lesson!
    await prisma.userProgress.create({
      data: {
        userId: studentUser.id,
        lessonId: firstMathLesson.id,
        status: ProgressStatus.AVAILABLE,
      },
    });
  }

  const today = new Date();
  for (let i = 2; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    await prisma.dailyLearningActivity.create({
      data: {
        userId: studentUser.id,
        activityDate: dateStr,
        activeSeconds: i === 0 ? 1200 : 1860, // today: 20 mins of 30 min goal!
        lessonsCompleted: i === 0 ? 0 : 1,
        quizzesCompleted: i === 0 ? 0 : 1,
        goalMinutes: 30,
        goalCompleted: i !== 0,
      },
    });
  }

  await prisma.diamondTransaction.createMany({
    data: [
      {
        userId: studentUser.id,
        amount: 5,
        type: 'LESSON_COMPLETE',
        description: 'Completed starter warm-up lesson',
        idempotencyKey: 'seed:lesson:1',
      },
      {
        userId: studentUser.id,
        amount: 10,
        type: 'DAILY_GOAL_COMPLETE',
        description: 'Completed 30-minute daily learning goal',
        idempotencyKey: 'seed:daily:1',
      },
    ],
  });

  const streak3Ach = await prisma.achievement.findUnique({ where: { code: 'STREAK_3' } });
  if (streak3Ach) {
    await prisma.userAchievement.create({
      data: { userId: studentUser.id, achievementId: streak3Ach.id },
    });
  }

  await runV2UpgradeSeed();

  console.log('Seed completed successfully!');
  const staffHint = process.env.STAFF_PASSWORD ? '(STAFF_PASSWORD)' : DEMO_PASSWORD;
  console.log(`Admin: ${adminUser.email} / ${staffHint}`);
  console.log(`Teacher: ${teacherUser.email} / ${staffHint}`);
  console.log(`Student: ${studentUser.email} / ${DEMO_PASSWORD}`);
  console.log(`Parent: ${parentUser.email} / ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
