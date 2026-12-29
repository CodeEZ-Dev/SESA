import { Response, NextFunction } from 'express';
import { AvatarItemCategory, DiamondTxType } from '@prisma/client';
import { AuthenticatedRequest } from '../middleware/auth';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';

export interface EquippedAvatar {
  character: string;
  hat: string;
  glasses: string;
  outfit: string;
  aura: string;
  pet: string;
}

export const DEFAULT_EQUIPPED_AVATAR: EquippedAvatar = {
  character: 'fox',
  hat: 'none',
  glasses: 'none',
  outfit: 'hoodie',
  aura: 'classic',
  pet: 'none',
};

const CATEGORY_TO_SLOT: Record<AvatarItemCategory, keyof EquippedAvatar> = {
  CHARACTER: 'character',
  HAT: 'hat',
  GLASSES: 'glasses',
  OUTFIT: 'outfit',
  AURA: 'aura',
  PET: 'pet',
};

const CHARACTER_EMOJI_MAP: Record<string, string> = {
  fox: '🦊',
  robo: '🤖',
  astro: '🧑‍🚀',
  ninja: '🥷',
  dragon: '🐉',
  galaxy: '🌟',
  wolf: '🐺',
  panda: '🐼',
  lion: '🦁',
  cat: '🐱',
  bunny: '🐰',
  owlhero: '🦉',
  phoenixhero: '🔥',
  knight: '🛡️',
  wizardhero: '🧙',
  cyberpunk: '⚡',
};

function characterToEmoji(assetKey: string): string {
  const species = assetKey.split(':')[0];
  return CHARACTER_EMOJI_MAP[species] || '🦊';
}

export function parseEquippedAvatar(jsonStr?: string | null): EquippedAvatar {
  if (!jsonStr) return { ...DEFAULT_EQUIPPED_AVATAR };
  try {
    const parsed = JSON.parse(jsonStr);
    return {
      character: typeof parsed.character === 'string' ? parsed.character : DEFAULT_EQUIPPED_AVATAR.character,
      hat: typeof parsed.hat === 'string' ? parsed.hat : DEFAULT_EQUIPPED_AVATAR.hat,
      glasses: typeof parsed.glasses === 'string' ? parsed.glasses : DEFAULT_EQUIPPED_AVATAR.glasses,
      outfit: typeof parsed.outfit === 'string' ? parsed.outfit : DEFAULT_EQUIPPED_AVATAR.outfit,
      aura: typeof parsed.aura === 'string' ? parsed.aura : DEFAULT_EQUIPPED_AVATAR.aura,
      pet: typeof parsed.pet === 'string' ? parsed.pet : DEFAULT_EQUIPPED_AVATAR.pet,
    };
  } catch {
    return { ...DEFAULT_EQUIPPED_AVATAR };
  }
}

export async function getAvatarShop(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const categoryQuery = req.query.category ? String(req.query.category) : '';
    const filterQuery = req.query.filter ? String(req.query.filter).toUpperCase() : 'ALL';
    const searchQuery = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
    const speciesQuery = req.query.species ? String(req.query.species).trim().toLowerCase() : '';
    const pageNum = req.query.page ? Math.max(1, parseInt(String(req.query.page), 10) || 1) : null;
    const limitNum = req.query.limit
      ? Math.min(60, Math.max(6, parseInt(String(req.query.limit), 10) || 24))
      : 24;

    const [items, ownedRows, profile] = await Promise.all([
      prisma.avatarItem.findMany({
        where: { isActive: true },
        orderBy: [{ priceDiamonds: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
      }),
      prisma.userAvatarItem.findMany({
        where: { userId },
        select: { itemId: true },
      }),
      prisma.userProfile.findUnique({
        where: { userId },
        select: { diamondBalance: true, equippedAvatarJson: true },
      }),
    ]);

    const ownedSet = new Set(ownedRows.map((o) => o.itemId));
    const equippedAvatar = parseEquippedAvatar(profile?.equippedAvatarJson);

    const TIER_OFFSET_ORDER: Record<string, number> = {
      starter: 0,
      arena: 1,
      titan: 2,
      mythic: 3,
    };

    const proceduralGroupIndex = (item: { code: string; assetKey: string; sortOrder: number }) => {
      if (!item.code.startsWith('av_')) {
        return { isBase: 0, group: item.sortOrder, tier: 0 };
      }
      const [, , tier = 'starter'] = item.assetKey.split(':');
      // Procedural sortOrder was tier.orderOffset + seq, where seq wraps 1..256 per tier
      const tierBase =
        tier === 'starter' ? 10 : tier === 'arena' ? 556 : tier === 'titan' ? 1112 : 1668;
      const withinTierIdx = (((item.sortOrder - tierBase - 1) % 256) + 256) % 256;
      return {
        isBase: 1,
        group: withinTierIdx,
        tier: TIER_OFFSET_ORDER[tier] ?? 0,
      };
    };

    const enrichedAll = items
      .map((item) => {
        const slot = CATEGORY_TO_SLOT[item.category];
        const isOwned = item.priceDiamonds === 0 || ownedSet.has(item.id);
        const isEquipped = equippedAvatar[slot] === item.assetKey;
        return {
          ...item,
          owned: isOwned,
          equipped: isEquipped,
        };
      })
      .sort((a, b) => {
        if (filterQuery === 'OWNED' || filterQuery === 'FREE') {
          if (a.priceDiamonds !== b.priceDiamonds) return a.priceDiamonds - b.priceDiamonds;
          return a.sortOrder - b.sortOrder;
        }
        const ka = proceduralGroupIndex(a);
        const kb = proceduralGroupIndex(b);
        if (ka.isBase !== kb.isBase) return ka.isBase - kb.isBase;
        if (ka.group !== kb.group) return ka.group - kb.group;
        if (ka.tier !== kb.tier) return ka.tier - kb.tier;
        return a.sortOrder - b.sortOrder;
      });

    const categoryCounts: Record<string, number> = {};
    let freeCount = 0;
    for (const item of enrichedAll) {
      categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
      if (item.priceDiamonds === 0) freeCount++;
    }

    const filtered = enrichedAll.filter((item) => {
      if (categoryQuery && item.category !== categoryQuery) return false;
      if (filterQuery === 'FREE' && item.priceDiamonds !== 0) return false;
      if (filterQuery === 'OWNED' && !item.owned) return false;
      if ((filterQuery === 'PAID' || filterQuery === 'SHOP') && item.owned) return false;
      if (speciesQuery && item.category === 'CHARACTER') {
        const sp = item.assetKey.split(':')[0];
        if (sp !== speciesQuery) return false;
      }
      if (searchQuery) {
        const hay = `${item.name} ${item.description} ${item.rarity} ${item.assetKey}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    const totalItems = filtered.length;
    const totalPages = pageNum ? Math.max(1, Math.ceil(totalItems / limitNum)) : 1;
    const safePage = pageNum ? Math.min(pageNum, totalPages) : 1;
    const pagedItems = pageNum
      ? filtered.slice((safePage - 1) * limitNum, safePage * limitNum)
      : filtered;

    res.json({
      success: true,
      data: {
        diamondBalance: profile?.diamondBalance ?? 0,
        equippedAvatar,
        equippedAvatarJson: JSON.stringify(equippedAvatar),
        items: pagedItems,
        totalItems,
        totalCatalogCount: enrichedAll.length,
        totalCharactersCount: categoryCounts['CHARACTER'] || 0,
        freeCount,
        categoryCounts,
        page: safePage,
        totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function buyAvatarItem(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const itemId = req.params.itemId;

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.avatarItem.findUnique({ where: { id: itemId } });
      if (!item || !item.isActive) {
        throw new AppError('Avatar item not found', 404, 'AVATAR_ITEM_NOT_FOUND');
      }

      const profile = await tx.userProfile.findUnique({ where: { userId } });
      if (!profile) {
        throw new AppError('Student profile not found', 404, 'PROFILE_NOT_FOUND');
      }

      const existing = await tx.userAvatarItem.findUnique({
        where: { userId_itemId: { userId, itemId: item.id } },
      });

      const currentEquipped = parseEquippedAvatar(profile.equippedAvatarJson);
      const slot = CATEGORY_TO_SLOT[item.category];

      if (existing || item.priceDiamonds === 0) {
        const nextEquipped: EquippedAvatar = { ...currentEquipped, [slot]: item.assetKey };
        const nextJson = JSON.stringify(nextEquipped);
        await tx.userProfile.update({
          where: { userId },
          data: {
            equippedAvatarJson: nextJson,
            avatarEmoji: characterToEmoji(nextEquipped.character) || profile.avatarEmoji,
          },
        });
        return {
          alreadyOwned: true,
          item,
          diamondBalance: profile.diamondBalance,
          equippedAvatar: nextEquipped,
          equippedAvatarJson: nextJson,
        };
      }

      const debited = await tx.userProfile.updateMany({
        where: {
          userId,
          diamondBalance: { gte: item.priceDiamonds },
        },
        data: {
          diamondBalance: { decrement: item.priceDiamonds },
        },
      });

      if (debited.count === 0) {
        throw new AppError(
          `Not enough diamonds! You need ${item.priceDiamonds} 💎 to unlock ${item.name}.`,
          400,
          'INSUFFICIENT_DIAMONDS'
        );
      }

      await tx.diamondTransaction.create({
        data: {
          userId,
          amount: -item.priceDiamonds,
          type: DiamondTxType.AVATAR_PURCHASE,
          description: `Avatar Shop: ${item.name}`,
          idempotencyKey: `avatar_buy_${userId}_${item.id}`,
        },
      });

      await tx.userAvatarItem.create({
        data: {
          userId,
          itemId: item.id,
        },
      });

      const nextEquipped: EquippedAvatar = { ...currentEquipped, [slot]: item.assetKey };
      const nextJson = JSON.stringify(nextEquipped);
      const updatedProfile = await tx.userProfile.update({
        where: { userId },
        data: {
          equippedAvatarJson: nextJson,
          avatarEmoji: characterToEmoji(nextEquipped.character) || profile.avatarEmoji,
        },
      });

      return {
        alreadyOwned: false,
        item,
        diamondBalance: updatedProfile.diamondBalance,
        equippedAvatar: nextEquipped,
        equippedAvatarJson: nextJson,
      };
    });

    res.json({
      success: true,
      message: result.alreadyOwned
        ? `${result.item.name} equipped!`
        : `Unlocked and equipped ${result.item.name} for ${result.item.priceDiamonds} 💎!`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function equipAvatar(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const requested = req.body as Partial<EquippedAvatar>;

    const [profile, activeItems, ownedRows] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      prisma.avatarItem.findMany({ where: { isActive: true } }),
      prisma.userAvatarItem.findMany({ where: { userId }, select: { itemId: true } }),
    ]);

    if (!profile) {
      throw new AppError('Profile not found', 404, 'PROFILE_NOT_FOUND');
    }

    const ownedSet = new Set(ownedRows.map((o) => o.itemId));
    const current = parseEquippedAvatar(profile.equippedAvatarJson);
    const nextEquipped: EquippedAvatar = {
      character: requested.character ?? current.character,
      hat: requested.hat ?? current.hat,
      glasses: requested.glasses ?? current.glasses,
      outfit: requested.outfit ?? current.outfit,
      aura: requested.aura ?? current.aura,
      pet: requested.pet ?? current.pet,
    };

    for (const [category, slot] of Object.entries(CATEGORY_TO_SLOT) as Array<
      [AvatarItemCategory, keyof EquippedAvatar]
    >) {
      const assetKey = nextEquipped[slot];
      const item = activeItems.find((i) => i.category === category && i.assetKey === assetKey);
      if (!item) {
        throw new AppError(`Invalid avatar item "${assetKey}" for ${category}`, 400, 'INVALID_AVATAR_ITEM');
      }
      if (item.priceDiamonds > 0 && !ownedSet.has(item.id)) {
        throw new AppError(
          `You don't own "${item.name}" yet. Unlock it with ${item.priceDiamonds} 💎 first!`,
          403,
          'AVATAR_ITEM_LOCKED'
        );
      }
    }

    const nextJson = JSON.stringify(nextEquipped);
    const updated = await prisma.userProfile.update({
      where: { userId },
      data: {
        equippedAvatarJson: nextJson,
        avatarEmoji: characterToEmoji(nextEquipped.character) || profile.avatarEmoji,
      },
    });

    res.json({
      success: true,
      message: 'Avatar updated!',
      data: {
        equippedAvatar: nextEquipped,
        equippedAvatarJson: nextJson,
        avatarEmoji: updated.avatarEmoji,
      },
    });
  } catch (err) {
    next(err);
  }
}
