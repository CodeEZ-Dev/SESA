/**
 * Non-destructive SESA 2.0 content seed: avatar catalog, challenges, battles and world names.
 * Safe to run on every start; it never touches users or their progress.
 */
import { PrismaClient, AvatarItemCategory, ChallengeMetric, ChallengePeriod } from '@prisma/client';

const SPECIES: Array<[key: string, name: string, price: number]> = [
  ['fox', 'Fox', 0], ['robo', 'Bot', 0], ['astro', 'Astro', 0], ['ninja', 'Ninja', 40],
  ['dragon', 'Dragon', 200], ['galaxy', 'Starlight', 1500], ['wolf', 'Wolf', 40], ['panda', 'Panda', 0],
  ['lion', 'Lion', 80], ['cat', 'Lynx', 0], ['bunny', 'Hare', 0], ['owlhero', 'Owl', 80],
  ['phoenixhero', 'Phoenix', 500], ['knight', 'Knight', 150], ['wizardhero', 'Mage', 300],
  ['cyberpunk', 'Hacker', 1000],
];

const VARIANTS = [
  'classic', 'neon', 'frost', 'ember', 'shadow', 'solar', 'lunar', 'cyber',
  'aqua', 'jade', 'ruby', 'onyx', 'pixel', 'storm', 'nova', 'prism',
];

// sortBase matches the tier offsets the shop controller uses to interleave tiers.
const TIERS = [
  { key: 'starter', name: 'Starter', price: 0, rarity: 'FREE', sortBase: 10, color: '#22C55E' },
  { key: 'arena', name: 'Arena', price: 60, rarity: 'RARE', sortBase: 556, color: '#0EA5E9' },
  { key: 'titan', name: 'Titan', price: 350, rarity: 'EPIC', sortBase: 1112, color: '#D946EF' },
  { key: 'mythic', name: 'Mythic', price: 1500, rarity: 'LEGENDARY', sortBase: 1668, color: '#F59E0B' },
];

const GEAR: Array<[AvatarItemCategory, string, string, number]> = [
  ['HAT', 'none', 'No Hat', 0],
  ['HAT', 'cap', 'Neon Cap', 0],
  ['HAT', 'headphones', 'Beat Headphones', 40],
  ['HAT', 'crown', 'Royal Diamond Crown', 500],
  ['HAT', 'wizard', 'Grand Wizard Hat', 1200],
  ['GLASSES', 'none', 'No Glasses', 0],
  ['GLASSES', 'shades', 'Cool Shades', 6],
  ['GLASSES', 'visor', 'Laser Visor', 60],
  ['OUTFIT', 'hoodie', 'Explorer Hoodie', 0],
  ['OUTFIT', 'spacesuit', 'Space Suit', 150],
  ['OUTFIT', 'cyberarmor', 'Cyber Armor', 400],
  ['AURA', 'classic', 'Classic Glow', 0],
  ['AURA', 'cyber', 'Cyber Aura', 80],
  ['AURA', 'rainbow', 'Rainbow Aura', 600],
  ['PET', 'none', 'No Pet', 0],
  ['PET', 'buddy', 'SESA Buddy', 0],
  ['PET', 'phoenix', 'Baby Phoenix', 800],
];

function rarityFor(price: number): string {
  if (price === 0) return 'FREE';
  if (price >= 1000) return 'LEGENDARY';
  if (price >= 300) return 'EPIC';
  if (price >= 60) return 'RARE';
  return 'COMMON';
}

function buildCatalog() {
  const items: Array<{
    code: string;
    name: string;
    description: string;
    category: AvatarItemCategory;
    priceDiamonds: number;
    rarity: string;
    assetKey: string;
    accentColor?: string;
    sortOrder: number;
  }> = [];

  SPECIES.forEach(([key, name, price], i) => {
    items.push({
      code: `char_${key}`,
      name: `${name} Explorer`,
      description: `The original ${name} character.`,
      category: 'CHARACTER',
      priceDiamonds: price,
      rarity: rarityFor(price),
      assetKey: key,
      sortOrder: i + 1,
    });
  });

  GEAR.forEach(([category, key, name, price], i) => {
    items.push({
      code: `${category.toLowerCase()}_${key}`,
      name,
      description: price === 0 ? 'Free for every explorer.' : `Unlock ${name} with diamonds.`,
      category,
      priceDiamonds: price,
      rarity: rarityFor(price),
      assetKey: key,
      sortOrder: i + 1,
    });
  });

  for (const tier of TIERS) {
    let seq = 0;
    for (const variant of VARIANTS) {
      for (const [species, speciesName] of SPECIES) {
        seq++;
        const variantName = variant[0].toUpperCase() + variant.slice(1);
        items.push({
          code: `av_${species}_${variant}_${tier.key}`,
          name: `${variantName} ${speciesName} (${tier.name})`,
          description: `${tier.name} tier ${speciesName} with a ${variant} finish.`,
          category: 'CHARACTER',
          priceDiamonds: tier.price,
          rarity: tier.rarity,
          assetKey: `${species}:${variant}:${tier.key}`,
          accentColor: tier.color,
          sortOrder: tier.sortBase + seq,
        });
      }
    }
  }

  return items;
}

const CHALLENGES: Array<{
  code: string;
  title: string;
  description: string;
  period: ChallengePeriod;
  metric: ChallengeMetric;
  targetCount: number;
  rewardDiamonds: number;
  rewardXp: number;
}> = [
  { code: 'daily_correct_5', title: 'Sharp Shooter', description: 'Answer 5 questions correctly today.', period: 'DAILY', metric: 'QUESTIONS_CORRECT', targetCount: 5, rewardDiamonds: 5, rewardXp: 25 },
  { code: 'daily_lesson_1', title: 'One Step Forward', description: 'Complete 1 lesson today.', period: 'DAILY', metric: 'LESSONS_COMPLETED', targetCount: 1, rewardDiamonds: 5, rewardXp: 30 },
  { code: 'daily_minutes_15', title: 'Focus Time', description: 'Learn for 15 minutes today.', period: 'DAILY', metric: 'ACTIVE_MINUTES', targetCount: 15, rewardDiamonds: 5, rewardXp: 25 },
  { code: 'weekly_lessons_5', title: 'Weekly Adventurer', description: 'Complete 5 lessons this week.', period: 'WEEKLY', metric: 'LESSONS_COMPLETED', targetCount: 5, rewardDiamonds: 20, rewardXp: 100 },
  { code: 'weekly_xp_200', title: 'XP Climber', description: 'Earn 200 XP this week.', period: 'WEEKLY', metric: 'XP_EARNED', targetCount: 200, rewardDiamonds: 15, rewardXp: 50 },
];

const BATTLES = [
  { id: 'battle_math', slug: 'mathematics', title: 'Math Battle', mode: 'MATH_BATTLE' },
  { id: 'battle_english', slug: 'english', title: 'Vocabulary Clash', mode: 'VOCAB_CLASH' },
  { id: 'battle_science', slug: 'science', title: 'Science Quest', mode: 'SCIENCE_QUEST' },
];

const WORLDS: Record<string, [name: string, icon: string]> = {
  mathematics: ['Number Kingdom', 'Calculator'],
  english: ['Story Island', 'BookOpen'],
  tamil: ['Tamil Alphabet Garden', 'Languages'],
  hindi: ['Hindi Word Valley', 'Sparkles'],
  science: ['Discovery Lab', 'FlaskConical'],
  'social-science': ['Explorer Atlas', 'Globe2'],
};

export async function runV2UpgradeSeed(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    // SQLite has no skipDuplicates, so insert only the codes that are missing.
    const existing = new Set(
      (await prisma.avatarItem.findMany({ select: { code: true } })).map((i) => i.code)
    );
    const missing = buildCatalog().filter((i) => !existing.has(i.code));
    if (missing.length > 0) {
      await prisma.avatarItem.createMany({ data: missing });
    }

    for (const challenge of CHALLENGES) {
      await prisma.challenge.upsert({
        where: { code: challenge.code },
        create: challenge,
        update: {},
      });
    }

    const subjects = await prisma.subject.findMany();
    for (const subject of subjects) {
      const world = WORLDS[subject.slug];
      if (world) {
        await prisma.unit.updateMany({
          where: { subjectId: subject.id, worldName: 'Adventure World' },
          data: { worldName: world[0], worldIcon: world[1] },
        });
      }
    }

    for (const battle of BATTLES) {
      const subject = subjects.find((s) => s.slug === battle.slug);
      if (!subject) continue;
      const quiz = await prisma.quiz.findFirst({
        where: { lesson: { unit: { subjectId: subject.id, grade: { number: 5 } } } },
        orderBy: { createdAt: 'asc' },
      });
      if (!quiz) continue;
      await prisma.multiplayerBattle.upsert({
        where: { id: battle.id },
        create: {
          id: battle.id,
          title: battle.title,
          description: `Take on classmates in ${subject.name}. Your best score counts.`,
          mode: battle.mode,
          subjectId: subject.id,
          quizId: quiz.id,
        },
        update: { quizId: quiz.id },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runV2UpgradeSeed().catch((e) => {
    console.error('SESA 2.0 content seed failed:', e);
    process.exit(1);
  });
}
