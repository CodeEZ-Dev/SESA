import React from 'react';
import { AvatarItemCategory, EquippedAvatar } from '../types';

export const DEFAULT_EQUIPPED_AVATAR: EquippedAvatar = {
  character: 'fox',
  hat: 'none',
  glasses: 'none',
  outfit: 'hoodie',
  aura: 'classic',
  pet: 'none',
};

export const AVATAR_CATEGORY_META: Array<{
  key: AvatarItemCategory;
  label: string;
  slot: keyof EquippedAvatar;
}> = [
  { key: 'CHARACTER', label: 'Character', slot: 'character' },
  { key: 'HAT', label: 'Hat', slot: 'hat' },
  { key: 'GLASSES', label: 'Glasses', slot: 'glasses' },
  { key: 'OUTFIT', label: 'Outfit', slot: 'outfit' },
  { key: 'AURA', label: 'Aura', slot: 'aura' },
  { key: 'PET', label: 'Pet', slot: 'pet' },
];

const CHARACTERS: Record<string, string> = {
  fox: '🦊', robo: '🤖', astro: '🧑‍🚀', ninja: '🥷', dragon: '🐉', galaxy: '🌟',
  wolf: '🐺', panda: '🐼', lion: '🦁', cat: '🐱', bunny: '🐰', owlhero: '🦉',
  phoenixhero: '🔥', knight: '🛡️', wizardhero: '🧙', cyberpunk: '⚡',
};
const HATS: Record<string, string> = { cap: '🧢', headphones: '🎧', crown: '👑', wizard: '🎩' };
const GLASSES: Record<string, string> = { shades: '🕶️', visor: '🥽' };
const OUTFITS: Record<string, string> = { hoodie: '👕', spacesuit: '🚀', cyberarmor: '🦾' };
const PETS: Record<string, string> = { buddy: '🤖', phoenix: '🐦‍🔥' };
const AURAS: Record<string, string> = {
  classic: 'linear-gradient(135deg, #312E81, #1E1B4B)',
  cyber: 'linear-gradient(135deg, #0891B2, #4C1D95)',
  rainbow: 'linear-gradient(135deg, #F43F5E, #F59E0B, #22C55E, #0EA5E9, #8B5CF6)',
};
const TIER_COLORS: Record<string, string> = {
  starter: '#22C55E',
  arena: '#0EA5E9',
  titan: '#D946EF',
  mythic: '#F59E0B',
};

/** Procedural characters are keyed "species:variant:tier"; rotate the hue per variant. */
const VARIANT_HUES: Record<string, number> = {
  classic: 0, neon: 40, frost: 80, ember: 120, shadow: 160, solar: 200, lunar: 240, cyber: 280,
  aqua: 20, jade: 60, ruby: 100, onyx: 140, pixel: 180, storm: 220, nova: 260, prism: 320,
};

function parseEquipped(value?: EquippedAvatar | string | null): Partial<EquippedAvatar> {
  if (!value) return {};
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) || {};
  } catch {
    return {};
  }
}

interface RobloxAvatarProps {
  equipped?: EquippedAvatar | string | null;
  fallbackEmoji?: string | null;
  size?: number;
  roundedClass?: string;
  className?: string;
  showPet?: boolean;
}

export const RobloxAvatar: React.FC<RobloxAvatarProps> = ({
  equipped,
  fallbackEmoji,
  size = 64,
  roundedClass = 'rounded-2xl',
  className = '',
  showPet = true,
}) => {
  const config = { ...DEFAULT_EQUIPPED_AVATAR, ...parseEquipped(equipped) };
  const [species, variant = 'classic', tier] = config.character.split(':');

  const layer = (emoji: string | undefined, top: number, left: number, scale: number) =>
    emoji ? (
      <span
        aria-hidden="true"
        className="absolute leading-none select-none"
        style={{
          top: `${top}%`,
          left: `${left}%`,
          fontSize: size * scale,
          transform: 'translate(-50%, -50%)',
        }}
      >
        {emoji}
      </span>
    ) : null;

  return (
    <div
      role="img"
      aria-label={`SESA Avatar (${config.character})`}
      className={`relative overflow-hidden border-2 ${roundedClass} ${className}`}
      style={{
        width: size,
        height: size,
        background: AURAS[config.aura] || AURAS.classic,
        borderColor: (tier && TIER_COLORS[tier]) || '#8B5CF6',
      }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center leading-none select-none"
        style={{
          fontSize: size * 0.54,
          filter: VARIANT_HUES[variant] ? `hue-rotate(${VARIANT_HUES[variant]}deg)` : undefined,
        }}
      >
        {CHARACTERS[species] || fallbackEmoji || '🦊'}
      </span>
      {layer(OUTFITS[config.outfit], 83, 50, 0.3)}
      {layer(GLASSES[config.glasses], 47, 50, 0.3)}
      {layer(HATS[config.hat], 18, 50, 0.32)}
      {showPet && layer(PETS[config.pet], 80, 82, 0.24)}
    </div>
  );
};
