import { QuestionType } from '@prisma/client';

export interface DynamicQuestionRecord {
  id: string;
  type: QuestionType;
  prompt: string;
  optionsJson: string | null;
  correctAnswer: string;
  explanation: string;
  hint: string | null;
  language: string;
  orderIndex: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeNumericDistractors(answer: number, spread = 12): string[] {
  const set = new Set<number>([answer]);
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard++;
    const delta = randInt(-spread, spread);
    const candidate = answer + (delta === 0 ? randInt(1, 5) : delta);
    if (candidate >= 0 || answer < 0) {
      set.add(candidate);
    }
  }
  while (set.size < 4) {
    set.add(answer + set.size * 3 + 1);
  }
  return shuffle([...set]).map(String);
}

function genMathQuestion(grade: number, idx: number, idPrefix: string): DynamicQuestionRecord {
  const kind = idx % 5;

  // Grade 1-2: Addition, Subtraction, Skip Counting
  if (grade <= 2) {
    const a = randInt(4, grade === 1 ? 18 : 45);
    const b = randInt(3, grade === 1 ? 15 : 39);
    if (kind === 0) {
      const sum = a + b;
      return {
        id: `${idPrefix}_${idx + 1}`,
        type: QuestionType.MULTIPLE_CHOICE,
        prompt: `What is ${a} + ${b}?`,
        optionsJson: JSON.stringify(makeNumericDistractors(sum, 6)),
        correctAnswer: String(sum),
        explanation: `Start at ${a} and add ${b}. Breaking ${b} into smaller steps gives ${a} + ${b} = ${sum}.`,
        hint: 'Add the ones digits first, then the tens!',
        language: 'en',
        orderIndex: idx + 1,
      };
    }
    if (kind === 1) {
      const big = Math.max(a, b) + randInt(5, 15);
      const small = Math.min(a, b);
      const diff = big - small;
      return {
        id: `${idPrefix}_${idx + 1}`,
        type: QuestionType.NUMERIC,
        prompt: `You have ${big} stars and give away ${small}. How many stars are left?`,
        optionsJson: null,
        correctAnswer: String(diff),
        explanation: `Subtract ${small} from ${big}: ${big} - ${small} = ${diff}.`,
        hint: `Count down or subtract ${small} from ${big}.`,
        language: 'en',
        orderIndex: idx + 1,
      };
    }
    if (kind === 2) {
      const shown = a + b;
      const isTrue = Math.random() > 0.45;
      const displayed = isTrue ? shown : shown + pickRandom([-2, 3, 4]);
      return {
        id: `${idPrefix}_${idx + 1}`,
        type: QuestionType.TRUE_FALSE,
        prompt: `${a} + ${b} equals ${displayed}.`,
        optionsJson: JSON.stringify(['True', 'False']),
        correctAnswer: isTrue ? 'true' : 'false',
        explanation: `${a} + ${b} = ${shown}, so "${a} + ${b} equals ${displayed}" is ${isTrue ? 'True' : 'False'}.`,
        hint: `Calculate ${a} + ${b} carefully first.`,
        language: 'en',
        orderIndex: idx + 1,
      };
    }
    const step = pickRandom([2, 5, 10]);
    const start = step * randInt(1, 4);
    const ans = start + step * 3;
    return {
      id: `${idPrefix}_${idx + 1}`,
      type: QuestionType.FILL_IN_THE_BLANK,
      prompt: `Skip counting by ${step}s: ${start}, ${start + step}, ${start + step * 2}, ____`,
      optionsJson: null,
      correctAnswer: JSON.stringify([String(ans)]),
      explanation: `Each jump adds ${step}. ${start + step * 2} + ${step} = ${ans}.`,
      hint: `Add ${step} to ${start + step * 2}.`,
      language: 'en',
      orderIndex: idx + 1,
    };
  }

  // Grade 3-5: Multiplication breakdown, Division, Fractions/Percentages, Perimeter
  if (grade <= 5) {
    if (kind === 0) {
      const a = randInt(12, 38);
      const b = randInt(4, 9);
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      const ans = a * b;
      return {
        id: `${idPrefix}_${idx + 1}`,
        type: QuestionType.MULTIPLE_CHOICE,
        prompt: `What is ${a} × ${b}?`,
        optionsJson: JSON.stringify(makeNumericDistractors(ans, 18)),
        correctAnswer: String(ans),
        explanation: `Break ${a} into ${tens} + ${ones}: (${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b} = ${ans}.`,
        hint: `Multiply ${tens} × ${b} and ${ones} × ${b}, then add them!`,
        language: 'en',
        orderIndex: idx + 1,
      };
    }
    if (kind === 1) {
      const friends = randInt(3, 8);
      const each = randInt(4, 15);
      const total = friends * each;
      return {
        id: `${idPrefix}_${idx + 1}`,
        type: QuestionType.NUMERIC,
        prompt: `${total} chocolates are shared equally among ${friends} friends. How many does each friend get?`,
        optionsJson: null,
        correctAnswer: String(each),
        explanation: `Sharing equally means division: ${total} ÷ ${friends} = ${each} chocolates each.`,
        hint: `Think: ${friends} × ? = ${total}.`,
        language: 'en',
        orderIndex: idx + 1,
      };
    }
    if (kind === 2) {
      const x = randInt(12, 45);
      const mult = pickRandom([2, 3, 4, 5]);
      const real = x * mult;
      const isTrue = Math.random() > 0.45;
      const shown = isTrue ? real : real + pickRandom([5, -4, 10]);
      return {
        id: `${idPrefix}_${idx + 1}`,
        type: QuestionType.TRUE_FALSE,
        prompt: `${x} × ${mult} equals ${shown}.`,
        optionsJson: JSON.stringify(['True', 'False']),
        correctAnswer: isTrue ? 'true' : 'false',
        explanation: `${x} × ${mult} = ${real}. Therefore the statement is ${isTrue ? 'True' : 'False'}.`,
        hint: `Check ${x} × ${mult}.`,
        language: 'en',
        orderIndex: idx + 1,
      };
    }
    if (kind === 3) {
      const side = randInt(4, 16);
      const perimeter = side * 4;
      return {
        id: `${idPrefix}_${idx + 1}`,
        type: QuestionType.FILL_IN_THE_BLANK,
        prompt: `The perimeter of a square with side ${side} cm is ____ cm.`,
        optionsJson: null,
        correctAnswer: JSON.stringify([String(perimeter)]),
        explanation: `A square has 4 equal sides: ${side} + ${side} + ${side} + ${side} = ${perimeter} cm.`,
        hint: 'Multiply the side length by 4.',
        language: 'en',
        orderIndex: idx + 1,
      };
    }
    const basePairs = shuffle([
      ['Half of 100', '50'],
      ['Quarter of 100', '25'],
      ['Three-quarters of 100', '75'],
      ['One-tenth of 100', '10'],
      ['One-fifth of 100', '20'],
    ]).slice(0, 3);
    const pairObj = Object.fromEntries(basePairs);
    return {
      id: `${idPrefix}_${idx + 1}`,
      type: QuestionType.MATCH_FOLLOWING,
      prompt: 'Match each fraction expression to its value:',
      optionsJson: JSON.stringify(pairObj),
      correctAnswer: JSON.stringify(pairObj),
      explanation: basePairs.map(([k, v]) => `${k} = ${v}`).join(' • '),
      hint: 'Remember 1/2 = 50%, 1/4 = 25%, 1/5 = 20%, 1/10 = 10% of 100.',
      language: 'en',
      orderIndex: idx + 1,
    };
  }

  // Grade 6-12: Ratios, Percentages, Algebra, Powers & Geometry
  if (kind === 0) {
    const x = randInt(3, 14);
    const coeff = randInt(2, 6);
    const offset = randInt(4, 18);
    const rhs = coeff * x + offset;
    return {
      id: `${idPrefix}_${idx + 1}`,
      type: QuestionType.MULTIPLE_CHOICE,
      prompt: `Solve for x: ${coeff}x + ${offset} = ${rhs}`,
      optionsJson: JSON.stringify(makeNumericDistractors(x, 5)),
      correctAnswer: String(x),
      explanation: `Subtract ${offset} from both sides: ${coeff}x = ${rhs - offset}. Divide by ${coeff}: x = ${x}.`,
      hint: `First compute ${rhs} - ${offset}, then divide by ${coeff}.`,
      language: 'en',
      orderIndex: idx + 1,
    };
  }
  if (kind === 1) {
    const pct = pickRandom([10, 15, 20, 25, 30, 40]);
    const whole = pickRandom([60, 80, 120, 160, 200, 240, 300]);
    const ans = (pct * whole) / 100;
    return {
      id: `${idPrefix}_${idx + 1}`,
      type: QuestionType.NUMERIC,
      prompt: `What is ${pct}% of ${whole}?`,
      optionsJson: null,
      correctAnswer: String(ans),
      explanation: `${pct}% of ${whole} = (${pct} / 100) × ${whole} = ${ans}.`,
      hint: 'Find 10% first by dividing by 10, then scale.',
      language: 'en',
      orderIndex: idx + 1,
    };
  }
  if (kind === 2) {
    const triples: Array<[number, number, number]> = [
      [3, 4, 5],
      [6, 8, 10],
      [5, 12, 13],
      [9, 12, 15],
    ];
    const [a, b, c] = pickRandom(triples);
    return {
      id: `${idPrefix}_${idx + 1}`,
      type: QuestionType.MULTIPLE_CHOICE,
      prompt: `A right triangle has legs ${a} cm and ${b} cm. What is its hypotenuse?`,
      optionsJson: JSON.stringify(makeNumericDistractors(c, 5)),
      correctAnswer: String(c),
      explanation: `By Pythagoras theorem: √(${a}² + ${b}²) = √(${a * a} + ${b * b}) = √${c * c} = ${c} cm.`,
      hint: 'Use a² + b² = c².',
      language: 'en',
      orderIndex: idx + 1,
    };
  }
  const base = randInt(2, 9);
  const ans = base * base;
  return {
    id: `${idPrefix}_${idx + 1}`,
    type: QuestionType.FILL_IN_THE_BLANK,
    prompt: `Evaluate ${base}² + 10 = ____`,
    optionsJson: null,
    correctAnswer: JSON.stringify([String(ans + 10)]),
    explanation: `${base}² = ${base} × ${base} = ${ans}. Adding 10 gives ${ans + 10}.`,
    hint: `Multiply ${base} by itself first.`,
    language: 'en',
    orderIndex: idx + 1,
  };
}

const SCIENCE_BANK: Array<{
  type: QuestionType;
  prompt: string;
  options?: unknown;
  correct: unknown;
  explanation: string;
  hint: string;
}> = [
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'Which gas do plants absorb from the air during photosynthesis?',
    options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium'],
    correct: 'Carbon dioxide',
    explanation: 'Plants take in carbon dioxide and water using sunlight to make food (glucose) and release oxygen.',
    hint: 'Humans breathe it out, and plants breathe it in!',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'Which planet is known as the Red Planet?',
    options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
    correct: 'Mars',
    explanation: 'Mars looks reddish because its soil contains lots of iron oxide (rust).',
    hint: 'It is the 4th planet from the Sun.',
  },
  {
    type: QuestionType.TRUE_FALSE,
    prompt: 'Sound travels faster through solids than through air.',
    options: ['True', 'False'],
    correct: 'true',
    explanation: 'True! Particles are packed much closer together in solids, so sound vibrations pass quickly.',
    hint: 'Put your ear on a wooden desk and tap it gently.',
  },
  {
    type: QuestionType.FILL_IN_THE_BLANK,
    prompt: 'The boiling point of pure water at sea level is ____ °C.',
    correct: ['100', '100°c', '100 c'],
    explanation: 'Pure water boils into steam at 100 °C under normal atmospheric pressure.',
    hint: 'Freezing is 0 °C; boiling is a round 3-digit number.',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'Which organ pumps blood throughout the human body?',
    options: ['Lungs', 'Heart', 'Stomach', 'Brain'],
    correct: 'Heart',
    explanation: 'The heart works like a muscular pump sending oxygen-rich blood through arteries.',
    hint: 'You can feel it beating on your chest.',
  },
  {
    type: QuestionType.MATCH_FOLLOWING,
    prompt: 'Match each state of matter to an example:',
    options: { Ice: 'Solid', Water: 'Liquid', Steam: 'Gas' },
    correct: { Ice: 'Solid', Water: 'Liquid', Steam: 'Gas' },
    explanation: 'Ice has a fixed shape (Solid), liquid water flows (Liquid), and steam spreads out (Gas).',
    hint: 'Think of water in a freezer, glass, and kettle!',
  },
  {
    type: QuestionType.TRUE_FALSE,
    prompt: 'Lightning happens before thunder, even though we often notice them at different times.',
    options: ['True', 'False'],
    correct: 'true',
    explanation: 'True! Light travels nearly a million times faster than sound, so we see the flash before hearing thunder.',
    hint: 'Light speed vs sound speed!',
  },
];

const ENGLISH_BANK: Array<{
  type: QuestionType;
  prompt: string;
  options?: unknown;
  correct: unknown;
  explanation: string;
  hint: string;
}> = [
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'Choose the correct antonym (opposite) of "Ancient":',
    options: ['Old', 'Modern', 'Huge', 'Silent'],
    correct: 'Modern',
    explanation: '"Ancient" means very old, while "Modern" means new or present-day.',
    hint: 'Think of something from today rather than 2,000 years ago.',
  },
  {
    type: QuestionType.FILL_IN_THE_BLANK,
    prompt: 'Complete the sentence with the past tense of "go": Yesterday, Maya ____ to the library.',
    correct: ['went'],
    explanation: '"Go" is an irregular verb; its past tense is "went".',
    hint: 'Starts with the letter W.',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'Which word in "The bright star shone tonight" is an adjective?',
    options: ['star', 'bright', 'shone', 'tonight'],
    correct: 'bright',
    explanation: 'An adjective describes a noun. "Bright" describes the noun "star".',
    hint: 'Which word tells us what the star looks like?',
  },
  {
    type: QuestionType.TRUE_FALSE,
    prompt: 'The plural of "child" is "children".',
    options: ['True', 'False'],
    correct: 'true',
    explanation: 'True! "Child" has an irregular plural form: "children" (not childs).',
    hint: 'We say one child, many ____.',
  },
  {
    type: QuestionType.MATCH_FOLLOWING,
    prompt: 'Match each word to its synonym (similar meaning):',
    options: { Happy: 'Joyful', Fast: 'Quick', Big: 'Enormous' },
    correct: { Happy: 'Joyful', Fast: 'Quick', Big: 'Enormous' },
    explanation: 'Happy = Joyful, Fast = Quick, and Big = Enormous.',
    hint: 'Pair words with the same meaning.',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'Pick the sentence with correct punctuation:',
    options: [
      'where is my notebook.',
      'Where is my notebook?',
      'Where is my notebook!',
      'where is my notebook?',
    ],
    correct: 'Where is my notebook?',
    explanation: 'Questions start with a capital letter and end with a question mark (?).',
    hint: 'Check capitalization and the ending mark.',
  },
];

const TAMIL_BANK: Array<{
  type: QuestionType;
  prompt: string;
  options?: unknown;
  correct: unknown;
  explanation: string;
  hint: string;
}> = [
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'தமிழ் உயிரெழுத்துகளில் முதல் எழுத்து எது? (First Tamil vowel?)',
    options: ['ஆ', 'அ', 'இ', 'உ'],
    correct: 'அ',
    explanation: 'தமிழ் உயிரெழுத்துகள் (12) "அ" என்ற எழுத்தில் தொடங்குகின்றன.',
    hint: 'அம்மா (Amma) எந்த எழுத்தில் தொடங்கும்?',
  },
  {
    type: QuestionType.MATCH_FOLLOWING,
    prompt: 'தமிழ் சொற்களை ஆங்கிலப் பொருளுடன் பொருத்துக (Match Tamil words):',
    options: { 'மரம்': 'Tree', 'நீர்': 'Water', 'சூரியன்': 'Sun' },
    correct: { 'மரம்': 'Tree', 'நீர்': 'Water', 'சூரியன்': 'Sun' },
    explanation: 'மரம் = Tree, நீர் = Water, சூரியன் = Sun.',
    hint: 'Maram, Neer, Sooriyan.',
  },
  {
    type: QuestionType.TRUE_FALSE,
    prompt: 'தமிழில் மொத்தம் 12 உயிரெழுத்துகள் உள்ளன. (There are 12 Uyir letters in Tamil.)',
    options: ['True', 'False'],
    correct: 'true',
    explanation: 'சரி! அ முதல் ஔ வரை மொத்தம் 12 உயிரெழுத்துகள் உள்ளன.',
    hint: 'Count from அ to ஔ.',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: '"மலர்" என்பதன் ஆங்கிலப் பொருள் என்ன?',
    options: ['River', 'Flower', 'Mountain', 'Bird'],
    correct: 'Flower',
    explanation: '"மலர்" (Malar) என்றால் பூ / Flower என்று பொருள்.',
    hint: 'Something colourful in a garden.',
  },
  {
    type: QuestionType.FILL_IN_THE_BLANK,
    prompt: 'நன்றி (Nandri) means ____ in English.',
    correct: ['thank you', 'thanks'],
    explanation: '"நன்றி" (Nandri) is used to say Thank you in Tamil.',
    hint: 'You say this when someone helps you!',
  },
];

const HINDI_BANK: Array<{
  type: QuestionType;
  prompt: string;
  options?: unknown;
  correct: unknown;
  explanation: string;
  hint: string;
}> = [
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'हिन्दी वर्णमाला का पहला स्वर कौन-सा है? (First Hindi vowel?)',
    options: ['आ', 'अ', 'इ', 'उ'],
    correct: 'अ',
    explanation: 'हिन्दी के स्वर (Vowels) "अ" से शुरू होते हैं।',
    hint: 'अ से अनार!',
  },
  {
    type: QuestionType.MATCH_FOLLOWING,
    prompt: 'हिन्दी शब्दों का सही मिलान करें (Match Hindi words):',
    options: { 'पानी': 'Water', 'सूरज': 'Sun', 'किताब': 'Book' },
    correct: { 'पानी': 'Water', 'सूरज': 'Sun', 'किताब': 'Book' },
    explanation: 'पानी = Water, सूरज = Sun, किताब = Book.',
    hint: 'Paani, Sooraj, Kitaab.',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: '"पेड़" (Ped) का अंग्रेजी अर्थ क्या है?',
    options: ['Tree', 'House', 'Cloud', 'Star'],
    correct: 'Tree',
    explanation: '"पेड़" को अंग्रेजी में Tree कहते हैं।',
    hint: 'It gives us shade and fruits.',
  },
  {
    type: QuestionType.TRUE_FALSE,
    prompt: '"धन्यवाद" (Dhanyavaad) का अर्थ Thank you होता है।',
    options: ['True', 'False'],
    correct: 'true',
    explanation: 'सही! किसी की मदद के लिए हम धन्यवाद (Thank you) कहते हैं।',
    hint: 'Used when expressing gratitude.',
  },
  {
    type: QuestionType.FILL_IN_THE_BLANK,
    prompt: 'नमस्ते (Namaste) is a polite ____ in Hindi.',
    correct: ['greeting', 'hello'],
    explanation: '"नमस्ते" (Namaste) is a respectful greeting (Hello) in Hindi.',
    hint: 'Used when meeting someone.',
  },
];

const SOCIAL_BANK: Array<{
  type: QuestionType;
  prompt: string;
  options?: unknown;
  correct: unknown;
  explanation: string;
  hint: string;
}> = [
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'Which is the largest ocean on Earth?',
    options: ['Atlantic Ocean', 'Indian Ocean', 'Pacific Ocean', 'Arctic Ocean'],
    correct: 'Pacific Ocean',
    explanation: 'The Pacific Ocean covers nearly one-third of Earth’s surface, making it the largest ocean.',
    hint: 'Starts with P!',
  },
  {
    type: QuestionType.TRUE_FALSE,
    prompt: 'There are 7 continents on Earth.',
    options: ['True', 'False'],
    correct: 'true',
    explanation: 'True! Asia, Africa, North America, South America, Antarctica, Europe, and Australia.',
    hint: 'Count Asia, Africa, Europe, Australia, Antarctica, and the two Americas.',
  },
  {
    type: QuestionType.MATCH_FOLLOWING,
    prompt: 'Match each direction on a compass:',
    options: { Sunrise: 'East', Sunset: 'West', Top: 'North' },
    correct: { Sunrise: 'East', Sunset: 'West', Top: 'North' },
    explanation: 'The Sun rises in the East, sets in the West, and maps usually point North at the top.',
    hint: 'Remember NSEW on maps!',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    prompt: 'What is the capital city of India?',
    options: ['Mumbai', 'New Delhi', 'Chennai', 'Kolkata'],
    correct: 'New Delhi',
    explanation: 'New Delhi is the capital city of India, where Parliament House and Rashtrapati Bhavan are located.',
    hint: 'Located in northern India along the Yamuna river.',
  },
];

function fromBank(
  bank: typeof SCIENCE_BANK,
  count: number,
  language: string,
  idPrefix: string
): DynamicQuestionRecord[] {
  const picked = shuffle(bank).slice(0, Math.min(count, bank.length));
  return picked.map((item, idx) => {
    const opts =
      item.type === QuestionType.MULTIPLE_CHOICE && Array.isArray(item.options)
        ? shuffle(item.options)
        : item.options ?? null;
    return {
      id: `${idPrefix}_${idx + 1}`,
      type: item.type,
      prompt: item.prompt,
      optionsJson: opts ? JSON.stringify(opts) : null,
      correctAnswer:
        typeof item.correct === 'string' ? item.correct : JSON.stringify(item.correct),
      explanation: item.explanation,
      hint: item.hint,
      language,
      orderIndex: idx + 1,
    };
  });
}

export function generateDynamicQuestions(params: {
  subjectSlug: string;
  gradeNumber: number;
  count?: number;
}): DynamicQuestionRecord[] {
  const { subjectSlug, gradeNumber, count = 6 } = params;
  const nonce = Math.random().toString(36).slice(2, 8);
  const idPrefix = `dyn_${nonce}`;

  if (subjectSlug === 'mathematics') {
    const out: DynamicQuestionRecord[] = [];
    for (let i = 0; i < count; i++) {
      out.push(genMathQuestion(gradeNumber, i, idPrefix));
    }
    return out;
  }

  if (subjectSlug === 'science') {
    const sciDynamic = fromBank(SCIENCE_BANK, count - 1, 'en', idPrefix);
    const dist = randInt(40, 120) * 2;
    const hours = pickRandom([2, 4, 5]);
    const speed = dist / hours;
    sciDynamic.push({
      id: `${idPrefix}_${sciDynamic.length + 1}`,
      type: QuestionType.NUMERIC,
      prompt: `A bicycle travels ${dist} km in ${hours} hours. What is its average speed in km/h?`,
      optionsJson: null,
      correctAnswer: String(speed),
      explanation: `Speed = Distance ÷ Time = ${dist} ÷ ${hours} = ${speed} km/h.`,
      hint: `Divide ${dist} by ${hours}.`,
      language: 'en',
      orderIndex: sciDynamic.length + 1,
    });
    return sciDynamic;
  }

  if (subjectSlug === 'tamil') {
    return fromBank(TAMIL_BANK, count, 'ta', idPrefix);
  }
  if (subjectSlug === 'hindi') {
    return fromBank(HINDI_BANK, count, 'hi', idPrefix);
  }
  if (subjectSlug === 'social-science') {
    return fromBank(SOCIAL_BANK, count, 'en', idPrefix);
  }

  return fromBank(ENGLISH_BANK, count, 'en', idPrefix);
}
