import { AgeGroup } from '@prisma/client';
import { env } from '../config/env';

export interface ExplanationContext {
  questionPrompt: string;
  questionType: string;
  correctAnswer: string;
  studentAnswer: string;
  storedExplanation: string;
  ageGroup?: AgeGroup | null;
  language?: string;
}

export interface ExplanationResult {
  feedback: string;
  explanation: string;
  provider: string;
}

export interface IAIExplanationProvider {
  name: string;
  generate(ctx: ExplanationContext): Promise<ExplanationResult>;
}

export class DeterministicArithmeticProvider implements IAIExplanationProvider {
  name = 'deterministic-arithmetic';

  canHandle(prompt: string): boolean {
    return /\b(\d+)\s*([×xX*+\-÷/])\s*(\d+)\b/.test(prompt);
  }

  async generate(ctx: ExplanationContext): Promise<ExplanationResult> {
    const match = ctx.questionPrompt.match(/\b(\d+)\s*([×xX*+\-÷/])\s*(\d+)\b/);
    if (!match) {
      return {
        feedback: `Not quite! The correct answer is ${ctx.correctAnswer}.`,
        explanation: ctx.storedExplanation,
        provider: this.name,
      };
    }

    const a = Number(match[1]);
    const op = match[2];
    const b = Number(match[3]);
    let generated = ctx.storedExplanation;

    if (op === '×' || op === 'x' || op === 'X' || op === '*') {
      const product = a * b;
      if (a >= 10 && a < 100 && b < 10) {
        const tens = Math.floor(a / 10) * 10;
        const ones = a % 10;
        generated = [
          `${a} × ${b} means ${a} groups of ${b}.`,
          `${tens} × ${b} = ${tens * b}`,
          `${ones} × ${b} = ${ones * b}`,
          `${tens * b} + ${ones * b} = ${product}`,
          `Therefore, ${a} × ${b} = ${product}.`,
        ].join('\n');
      } else {
        generated = `${a} × ${b} means adding ${b} together ${a} times, which equals ${product}.`;
      }
    } else if (op === '+') {
      generated = `Start with ${a} and add ${b}. Counting up gives ${a} + ${b} = ${a + b}.`;
    } else if (op === '-') {
      generated = `Start with ${a} and take away ${b}. That leaves ${a - b}.`;
    } else if ((op === '÷' || op === '/') && b !== 0) {
      generated = `Think: how many groups of ${b} fit into ${a}? Since ${b} × ${Math.floor(a / b)} = ${a}, ${a} ÷ ${b} = ${a / b}.`;
    }

    return {
      feedback: `Not quite! The correct answer is ${ctx.correctAnswer}.`,
      explanation: ctx.storedExplanation || generated,
      provider: this.name,
    };
  }
}

export class StoredExplanationProvider implements IAIExplanationProvider {
  name = 'stored-explanation';

  async generate(ctx: ExplanationContext): Promise<ExplanationResult> {
    const prefix =
      ctx.ageGroup === AgeGroup.EARLY_PRIMARY
        ? "Good try! Let's look at this step by step:"
        : 'Good effort! Here is why:';

    const explanation = ctx.storedExplanation?.trim()
      ? ctx.storedExplanation
      : `${prefix} The correct answer is ${ctx.correctAnswer}.`;

    return {
      feedback: `Not quite! The correct answer is ${ctx.correctAnswer}.`,
      explanation,
      provider: this.name,
    };
  }
}

export class AIExplanationService {
  private arithmeticProvider = new DeterministicArithmeticProvider();
  private storedProvider = new StoredExplanationProvider();

  async explainWrongAnswer(ctx: ExplanationContext): Promise<ExplanationResult> {
    // Future external LLM provider hook: only runs if explicitly configured via env.AI_API_KEY
    if (env.aiProvider === 'llm' && env.aiApiKey) {
      // Safe fallback to deterministic/stored logic when offline or unimplemented
    }

    if (ctx.storedExplanation && ctx.storedExplanation.trim().length > 0) {
      return this.storedProvider.generate(ctx);
    }

    if (this.arithmeticProvider.canHandle(ctx.questionPrompt)) {
      return this.arithmeticProvider.generate(ctx);
    }

    return this.storedProvider.generate(ctx);
  }

  async askSesaBuddy(params: {
    question: string;
    studentName?: string;
    gradeNumber?: number;
    ageGroup?: AgeGroup | null;
    diamondBalance?: number;
    level?: number;
    streakDays?: number;
    subject?: string;
  }): Promise<{
    reply: string;
    hint?: string;
    practicePrompt?: { prompt: string; answer: string; explanation: string };
    provider: string;
  }> {
    const raw = params.question.trim();
    const q = raw.toLowerCase();
    const cleanWord = q.replace(/[^a-z0-9\s]/g, '').trim();
    const grade = params.gradeNumber || 5;
    const firstName = params.studentName?.trim().split(/\s+/)[0] || '';
    const diamonds = params.diamondBalance ?? 0;
    const level = params.level ?? 1;

    // 1. Conversational Greetings ("hi", "hello", "hey", "good morning", etc.)
    if (
      /^(hi+|hey+|hello+|yo+|hii+|heyy+|sup|namaste|vanakkam|hola|good\s+(morning|afternoon|evening))(\s+(sesa|buddy|bro|friend))?$/.test(
        cleanWord
      )
    ) {
      const greetingWord = cleanWord.startsWith('hello')
        ? 'Hello'
        : cleanWord.startsWith('hey')
        ? 'Hey'
        : cleanWord.startsWith('good ')
        ? cleanWord.replace(/\b\w/g, (c) => c.toUpperCase())
        : 'Hi';
      return {
        reply: `${greetingWord} superstar${firstName ? ` (${firstName})` : ''}! 👋 What's on your mind today? Ready to tackle a Math puzzle, explore Science, or practice languages?`,
        hint: 'Try asking: "What is 25% of 80?", "Solve 3x + 4 = 19", "Explain photosynthesis", or "How do I earn diamonds?"',
        provider: 'sesa-buddy-chat',
      };
    }

    // 2. How are you / Casual Check-in
    if (/(how are you|how r u|whats up|what is up|how is it going|how do you feel)/.test(cleanWord)) {
      return {
        reply: `I'm feeling supercharged and ready to learn with you! ⚡ You're currently at Level ${level} with ${diamonds} 💎 diamonds. What topic should we explore next?`,
        hint: 'Pick any subject or ask me a math problem directly!',
        provider: 'sesa-buddy-chat',
      };
    }

    // 3. Thanks / Positive Reactions
    if (/^(thanks|thank you|thx|ty|cool|nice|awesome|great|super|ok|okay|wow|good job)$/.test(cleanWord)) {
      return {
        reply: `You're welcome, superstar! 🌟 Let me know whenever you want another explanation, quiz hint, or practice challenge!`,
        practicePrompt: {
          prompt: 'Bonus brain warm-up: What is 15 × 6?',
          answer: '90',
          explanation: '10 × 6 = 60 and 5 × 6 = 30. 60 + 30 = 90!',
        },
        provider: 'sesa-buddy-chat',
      };
    }

    // 4. Goodbye
    if (/^(bye|goodbye|see you|see ya|cya|good night)$/.test(cleanWord)) {
      return {
        reply: `Bye superstar! 👋 Great work today — don't forget to claim your Daily Rewards tomorrow! ✨`,
        provider: 'sesa-buddy-chat',
      };
    }

    // 5. Identity / Help
    if (/(who are you|what can you do|your name|help me|what are you)/.test(cleanWord)) {
      return {
        reply: `I'm SESA Buddy 🤖 — your personal Grade ${grade} study co-pilot! I can solve arithmetic step-by-step, solve equations like 3x + 4 = 19, compute percentages, explain Science/English/Tamil/Hindi topics, and share tips for earning 💎 Diamonds.`,
        hint: 'Try typing any equation, percentage, or concept question!',
        provider: 'sesa-buddy-chat',
      };
    }

    // 6. Linear equation solver: e.g. "3x + 4 = 19" or "2x - 5 = 11"
    const eqMatch = raw.match(/(-?\d*)\s*x\s*([+-])\s*(\d+)\s*=\s*(-?\d+)/i);
    if (eqMatch) {
      const a = eqMatch[1] === '' || eqMatch[1] === '+' ? 1 : eqMatch[1] === '-' ? -1 : Number(eqMatch[1]);
      const sign = eqMatch[2] === '-' ? -1 : 1;
      const b = sign * Number(eqMatch[3]);
      const c = Number(eqMatch[4]);
      if (a !== 0) {
        const rhsAfterMove = c - b;
        const xVal = Math.round((rhsAfterMove / a) * 100) / 100;
        const moveText = b >= 0 ? `Subtract ${b}` : `Add ${Math.abs(b)}`;
        return {
          reply: `Let's solve ${eqMatch[0]} step by step:\nStep 1: ${moveText} on both sides → ${a}x = ${rhsAfterMove}.\nStep 2: Divide both sides by ${a} → x = ${xVal}.`,
          hint: 'Always undo addition/subtraction first, then undo multiplication!',
          practicePrompt: {
            prompt: `Your turn! Solve: 2x + 6 = 16`,
            answer: '5',
            explanation: '2x = 16 - 6 = 10, so x = 10 ÷ 2 = 5!',
          },
          provider: 'sesa-buddy-math',
        };
      }
    }

    // 7. Percentage calculator: e.g. "25% of 80"
    const pctMatch = raw.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of)\s*(\d+(?:\.\d+)?)/i);
    if (pctMatch) {
      const pct = Number(pctMatch[1]);
      const whole = Number(pctMatch[2]);
      const ans = Math.round(((pct * whole) / 100) * 100) / 100;
      return {
        reply: `To find ${pct}% of ${whole}:\nStep 1: Convert ${pct}% to ${pct}/100.\nStep 2: Multiply (${pct} ÷ 100) × ${whole} = ${ans}.`,
        hint: `Quick trick: 10% of ${whole} is ${whole / 10}!`,
        practicePrompt: {
          prompt: `Try one: What is 10% of 90?`,
          answer: '9',
          explanation: '10% of 90 = 90 ÷ 10 = 9!',
        },
        provider: 'sesa-buddy-math',
      };
    }

    // 8. Arithmetic expression inside student's question
    const mathMatch = raw.match(/\b(\d+)\s*([×xX*+\-÷/])\s*(\d+)\b/);
    if (mathMatch) {
      const a = Number(mathMatch[1]);
      const op = mathMatch[2];
      const b = Number(mathMatch[3]);
      let ans = 0;
      if (op === '+') ans = a + b;
      else if (op === '-') ans = a - b;
      else if (op === '×' || op === 'x' || op === 'X' || op === '*') ans = a * b;
      else if ((op === '÷' || op === '/') && b !== 0) ans = Math.round((a / b) * 100) / 100;

      const res = await this.arithmeticProvider.generate({
        questionPrompt: raw,
        questionType: 'NUMERIC',
        correctAnswer: String(ans),
        studentAnswer: '',
        storedExplanation: '',
        ageGroup: params.ageGroup,
      });

      return {
        reply: `Great question! Let's break ${a} ${op} ${b} down together:\n${res.explanation}`,
        hint: 'Try splitting big numbers into tens and ones first!',
        practicePrompt: {
          prompt: `Your turn! What is ${Math.max(2, a - 2)} ${op} ${b}?`,
          answer: String(
            op === '+'
              ? Math.max(2, a - 2) + b
              : op === '-'
              ? Math.max(2, a - 2) - b
              : op === '÷' || op === '/'
              ? Math.round((Math.max(2, a - 2) / (b || 1)) * 100) / 100
              : Math.max(2, a - 2) * b
          ),
          explanation: `Just apply the same step-by-step method you learned!`,
        },
        provider: 'sesa-buddy-math',
      };
    }

    // 9. Gamification / Diamonds / Avatar / Streaks
    if (/(diamond|robux|reward|daily|chest|avatar|shop|streak|heart)/.test(cleanWord)) {
      return {
        reply: `You currently have ${diamonds} 💎 Diamonds at Level ${level}! Earn more from 7-Day Daily Rewards (+5 to +100 💎), completing lessons (+5 💎), and 5/10 quiz streaks (+10/+20 💎). Then visit Avatar Studio to equip 260+ FREE items or unlock Rare & Legendary (1,000+ 💎) heroes!`,
        hint: 'Open Daily Rewards on Home each day to build up to the +100 💎 Day 7 Jackpot!',
        provider: 'sesa-buddy-rewards',
      };
    }

    if (q.includes('division') || q.includes('divide')) {
      return {
        reply:
          'No problem! Imagine you have 12 chocolates and want to share them equally among 3 friends. How many chocolates will each friend receive?',
        hint: 'Count how many groups of 3 fit inside 12 (3, 6, 9, 12)!',
        practicePrompt: {
          prompt: 'Quick try: If 12 chocolates are shared among 3 friends, how many does each get?',
          answer: '4',
          explanation: '12 ÷ 3 = 4 chocolates for each friend!',
        },
        provider: 'sesa-buddy-concept',
      };
    }

    if (q.includes('multiply') || q.includes('multiplication') || q.includes('times')) {
      return {
        reply: `Multiplication is super-fast repeated addition! For Grade ${grade}, try splitting two-digit numbers into tens and ones — like 24 × 9 = (20 × 9) + (4 × 9) = 180 + 36 = 216.`,
        hint: 'Break the bigger number into tens + ones, multiply each, then add!',
        practicePrompt: {
          prompt: 'Try one: What is 14 × 5?',
          answer: '70',
          explanation: '10 × 5 = 50 and 4 × 5 = 20. 50 + 20 = 70!',
        },
        provider: 'sesa-buddy-concept',
      };
    }

    if (q.includes('fraction')) {
      return {
        reply:
          'Think of a pizza! If a pizza is cut into 4 equal slices and you eat 1 slice, you ate 1/4. The bottom number tells total equal slices, and the top number tells how many slices you took!',
        hint: 'Same bottom numbers? Just add the top numbers!',
        practicePrompt: {
          prompt: 'If you eat 2 slices out of 5 equal slices, what fraction is left? (e.g. 3/5)',
          answer: '3/5',
          explanation: '5 - 2 = 3 slices left out of 5, which is 3/5!',
        },
        provider: 'sesa-buddy-concept',
      };
    }

    if (q.includes('area') || q.includes('perimeter') || q.includes('geometry') || q.includes('triangle')) {
      return {
        reply:
          'Geometry trick: Perimeter is the distance AROUND a shape (add all sides), while Area is the space INSIDE (for a rectangle, Length × Width)!',
        hint: 'Square of side s: Perimeter = 4 × s, Area = s × s.',
        practicePrompt: {
          prompt: 'What is the perimeter of a square with side 6 cm?',
          answer: '24',
          explanation: '4 × 6 = 24 cm!',
        },
        provider: 'sesa-buddy-concept',
      };
    }

    if (q.includes('photosynthesis') || q.includes('plant')) {
      return {
        reply:
          'Plants are like solar-powered kitchens! 🌱 Using sunlight, water from roots, and carbon dioxide from air, leaves make glucose (food) and release fresh oxygen for us to breathe!',
        hint: 'Remember: CO₂ + Water + Sunlight → Food + Oxygen.',
        provider: 'sesa-buddy-science',
      };
    }

    if (q.includes('gravity') || q.includes('force') || q.includes('magnet')) {
      return {
        reply:
          'Gravity is Earth’s invisible pull that keeps our feet on the ground and planets orbiting the Sun! 🌍 Bigger mass = stronger gravitational pull.',
        hint: 'Sir Isaac Newton explained gravity after watching an apple fall!',
        provider: 'sesa-buddy-science',
      };
    }

    if (q.includes('noun') || q.includes('verb') || q.includes('adjective') || q.includes('grammar') || q.includes('english')) {
      return {
        reply:
          'Quick English Grammar guide: A Noun names a person/place/thing (dog, school), a Verb is an action word (run, learn), and an Adjective describes a noun (bright, clever)!',
        hint: 'In "The clever fox jumps", clever = adjective, fox = noun, jumps = verb!',
        provider: 'sesa-buddy-language',
      };
    }

    if (q.includes('tamil') || q.includes('தமிழ்')) {
      return {
        reply:
          'தமிழ் learning tip! Remember: "வணக்கம்" means Hello, "நன்றி" means Thank you, and Tamil has 12 Uyir (vowel) letters starting from அ to ஔ.',
        hint: 'Try reading Tamil words syllable by syllable!',
        provider: 'sesa-buddy-language',
      };
    }

    if (q.includes('hindi') || q.includes('हिन्दी')) {
      return {
        reply:
          'हिन्दी learning tip! Naming words (persons, places, things) are called संज्ञा (Noun) — like राम, दिल्ली, किताब.',
        hint: 'Look for the person, place, or object in the sentence!',
        provider: 'sesa-buddy-language',
      };
    }

    if (q.includes('planet') || q.includes('solar') || q.includes('science') || q.includes('water cycle')) {
      return {
        reply:
          'Science Explorer tip! In our Solar System, 8 planets orbit the Sun, and on Earth the Water Cycle moves water through Evaporation (sun heats water), Condensation (clouds form), and Precipitation (rain falls)!',
        hint: 'Look at how energy from the Sun drives both day/night warmth and rain!',
        provider: 'sesa-buddy-science',
      };
    }

    return {
      reply: `Interesting question about "${raw}"! Let's think it through logically for ${params.subject || `Grade ${grade}`}: identify what you know first, break it into one smaller step, and test it with an example. Tell me the exact problem or topic (like Math, Science, Grammar, Tamil, or Hindi) and I'll walk through it with you!`,
      hint: 'Ask something like "Hi", "25% of 80", "Solve 3x + 4 = 19", or "Explain photosynthesis"!',
      provider: 'sesa-buddy-general',
    };
  }
}

export const aiExplanationService = new AIExplanationService();
