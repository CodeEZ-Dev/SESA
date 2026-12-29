import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Gem,
  Lock,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Store,
} from 'lucide-react';
import { api, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { playSesaSound } from '../services/sound';
import {
  AVATAR_CATEGORY_META,
  DEFAULT_EQUIPPED_AVATAR,
  RobloxAvatar,
} from '../components/RobloxAvatar';
import { AvatarItemCategory, AvatarShopItem, EquippedAvatar } from '../types';

interface ShopResponse {
  diamondBalance: number;
  equippedAvatar: EquippedAvatar;
  equippedAvatarJson: string;
  items: AvatarShopItem[];
  totalItems: number;
  totalCatalogCount: number;
  totalCharactersCount: number;
  freeCount: number;
  categoryCounts: Record<string, number>;
  page: number;
  totalPages: number;
}

const RARITY_STYLES: Record<string, string> = {
  FREE: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  COMMON: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
  RARE: 'bg-violet-500/20 text-violet-300 border-violet-400/40',
  EPIC: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40',
  LEGENDARY: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
};

const SPECIES_FILTERS = [
  { key: '', label: 'All Species' },
  { key: 'fox', label: 'Fox' },
  { key: 'robo', label: 'Bot' },
  { key: 'astro', label: 'Astro' },
  { key: 'ninja', label: 'Ninja' },
  { key: 'dragon', label: 'Dragon' },
  { key: 'wolf', label: 'Wolf' },
  { key: 'panda', label: 'Panda' },
  { key: 'lion', label: 'Lion' },
  { key: 'cat', label: 'Lynx' },
  { key: 'bunny', label: 'Hare' },
  { key: 'owlhero', label: 'Owl' },
  { key: 'phoenixhero', label: 'Phoenix' },
  { key: 'knight', label: 'Knight' },
  { key: 'wizardhero', label: 'Mage' },
  { key: 'cyberpunk', label: 'Hacker' },
  { key: 'galaxy', label: 'Starlight' },
];

export const AvatarShopPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [items, setItems] = useState<AvatarShopItem[]>([]);
  const [equipped, setEquipped] = useState<EquippedAvatar>(DEFAULT_EQUIPPED_AVATAR);
  const [diamondBalance, setDiamondBalance] = useState<number>(user?.profile?.diamondBalance ?? 0);
  const [activeCategory, setActiveCategory] = useState<AvatarItemCategory>('CHARACTER');
  const [filterMode, setFilterMode] = useState<'ALL' | 'OWNED' | 'SHOP'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalCatalogCount, setTotalCatalogCount] = useState(0);
  const [freeCount, setFreeCount] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});

  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const reqSeqRef = React.useRef(0);

  const soundEnabled = user?.profile?.soundEnabled ?? true;

  const loadShop = async (opts?: {
    cat?: AvatarItemCategory;
    filter?: 'ALL' | 'OWNED' | 'SHOP';
    search?: string;
    species?: string;
    targetPage?: number;
  }) => {
    const seq = ++reqSeqRef.current;
    const cat = opts?.cat ?? activeCategory;
    const filt = opts?.filter ?? filterMode;
    const q = opts?.search ?? debouncedSearch;
    const sp = opts?.species ?? speciesFilter;
    const pg = opts?.targetPage ?? page;

    const params = new URLSearchParams({
      category: cat,
      filter: filt,
      page: String(pg),
      limit: '24',
    });
    if (q.trim()) params.set('search', q.trim());
    if (cat === 'CHARACTER' && sp) params.set('species', sp);

    try {
      const data = await api.get<ShopResponse>(`/avatar/shop?${params.toString()}`);
      if (seq !== reqSeqRef.current) return;
      setItems(data.items);
      setEquipped(data.equippedAvatar);
      setDiamondBalance(data.diamondBalance);
      setTotalPages(data.totalPages || 1);
      setTotalItems(data.totalItems ?? data.items.length);
      setTotalCatalogCount(data.totalCatalogCount ?? data.items.length);
      setFreeCount(data.freeCount ?? 0);
      setCategoryCounts(data.categoryCounts || {});
      setPage(data.page || 1);
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to load Avatar Shop.',
      });
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 150);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    loadShop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, filterMode, speciesFilter, page, debouncedSearch]);

  const currentSlot = useMemo(
    () => AVATAR_CATEGORY_META.find((c) => c.key === activeCategory)?.slot || 'character',
    [activeCategory]
  );

  const handleEquip = async (item: AvatarShopItem) => {
    setBusyItemId(item.id);
    setFeedback(null);
    try {
      const res = await api.post<{ equippedAvatar: EquippedAvatar }>('/avatar/equip', {
        [currentSlot]: item.assetKey,
      });
      playSesaSound('click', soundEnabled);
      setEquipped(res.equippedAvatar);
      setItems((prev) =>
        prev.map((i) =>
          i.category === item.category ? { ...i, equipped: i.assetKey === item.assetKey } : i
        )
      );
      setFeedback({ type: 'ok', text: `Equipped ${item.name}!` });
      await refreshUser();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Could not equip item.',
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleBuy = async (item: AvatarShopItem) => {
    setBusyItemId(item.id);
    setFeedback(null);
    try {
      const res = await api.post<{
        diamondBalance: number;
        equippedAvatar: EquippedAvatar;
        item: AvatarShopItem;
      }>(`/avatar/buy/${item.id}`);
      playSesaSound('diamond', soundEnabled);
      setDiamondBalance(res.diamondBalance);
      setEquipped(res.equippedAvatar);
      setItems((prev) =>
        prev.map((i) => {
          if (i.id === item.id) return { ...i, owned: true, equipped: true };
          if (i.category === item.category) return { ...i, equipped: false };
          return i;
        })
      );
      setFeedback({
        type: 'ok',
        text: `Unlocked & equipped ${item.name} for ${item.priceDiamonds} 💎!`,
      });
      await refreshUser();
    } catch (err) {
      playSesaSound('wrong', soundEnabled);
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Purchase failed.',
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRandomizeOwned = async () => {
    setBusyItemId('randomize');
    try {
      const ownedRes = await api.get<ShopResponse>('/avatar/shop?filter=OWNED');
      const next: Partial<EquippedAvatar> = {};
      for (const meta of AVATAR_CATEGORY_META) {
        const pool = ownedRes.items.filter((i) => i.category === meta.key && i.owned);
        if (pool.length > 0) {
          const pick = pool[Math.floor(Math.random() * pool.length)];
          next[meta.slot] = pick.assetKey;
        }
      }
      const res = await api.post<{ equippedAvatar: EquippedAvatar }>('/avatar/equip', next);
      playSesaSound('correct', soundEnabled);
      setEquipped(res.equippedAvatar);
      await loadShop();
      await refreshUser();
      setFeedback({ type: 'ok', text: 'Randomized from your owned wardrobe!' });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleResetStarter = async () => {
    setBusyItemId('reset');
    try {
      const res = await api.post<{ equippedAvatar: EquippedAvatar }>(
        '/avatar/equip',
        DEFAULT_EQUIPPED_AVATAR
      );
      playSesaSound('click', soundEnabled);
      setEquipped(res.equippedAvatar);
      await loadShop();
      await refreshUser();
      setFeedback({ type: 'ok', text: 'Reset to starter avatar.' });
    } finally {
      setBusyItemId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center font-extrabold text-cyan-300">
        Loading 1,000+ SESA Avatars...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/40 text-cyan-300 text-xs font-black uppercase tracking-wider mb-1.5">
            <Store className="w-3.5 h-3.5" /> {totalCatalogCount.toLocaleString()}+ Avatars &amp; Gear • {freeCount}+ FREE
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Avatar Studio &amp; Shop</h1>
          <p className="text-sm font-bold text-slate-400">
            Equip {freeCount}+ FREE local items anytime with 0 diamonds, or unlock rare collector gear with 💎 Diamonds!
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div
            data-testid="avatar-shop-diamonds"
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 shadow-neon-cyan"
          >
            <Gem className="w-5 h-5 text-cyan-300 fill-cyan-300" />
            <div>
              <p className="text-[10px] font-black text-cyan-300 uppercase leading-none">Your Diamonds</p>
              <p className="text-lg font-black text-white leading-tight">{diamondBalance} 💎</p>
            </div>
          </div>
          <Link
            to="/learn"
            className="btn-chunky px-4 py-2.5 bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-chunky-green text-xs"
          >
            Earn More 💎
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl font-bold text-sm border animate-pop-in ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Roblox-Style Stage */}
        <div className="lg:col-span-5 sesa-card p-6 border-violet-500/35 bg-gradient-to-b from-[#171C37] to-[#101427] space-y-5 lg:sticky lg:top-20">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="relative p-3 rounded-3xl bg-[#0B0E1A]/80 border border-cyan-400/30 shadow-neon-purple">
              <RobloxAvatar
                equipped={equipped}
                size={196}
                roundedClass="rounded-3xl"
                className="border-0"
              />
              <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-violet-600 border border-violet-300/40 text-white text-[11px] font-black whitespace-nowrap shadow-lg">
                {user?.fullName || 'Explorer'} • Lvl {user?.profile?.level ?? 1}
              </span>
            </div>

            <div className="pt-2 flex flex-wrap justify-center gap-1.5">
              {AVATAR_CATEGORY_META.map((meta) => (
                <button
                  key={meta.key}
                  type="button"
                  onClick={() => {
                    setActiveCategory(meta.key);
                    setPage(1);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-300"
                >
                  <span className="text-slate-400">{meta.label}:</span>{' '}
                  <span className="text-cyan-300">{equipped[meta.slot]}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 w-full">
              <button
                type="button"
                disabled={busyItemId !== null}
                onClick={handleRandomizeOwned}
                className="btn-chunky py-2.5 bg-violet-600 hover:bg-violet-500 text-white shadow-chunky-purple text-xs"
              >
                <Shuffle className="w-4 h-4" />
                <span>Randomize</span>
              </button>
              <button
                type="button"
                disabled={busyItemId !== null}
                onClick={handleResetStarter}
                className="py-2.5 rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 font-black text-xs inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Starter</span>
              </button>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#0B0E1A]/75 border border-white/10 space-y-2 text-xs">
            <p className="font-black text-amber-300 flex items-center gap-1.5 uppercase tracking-wider">
              <Sparkles className="w-4 h-4" /> How to Earn Diamonds
            </p>
            <ul className="space-y-1 font-bold text-slate-300">
              <li>• Daily Treasure Chest on Home: +5 💎</li>
              <li>• Complete any Lesson: +5 💎</li>
              <li>• 5 Correct Answers in a Row: +10 💎</li>
              <li>• 10 Correct Answers in a Row: +20 💎</li>
            </ul>
          </div>
        </div>

        {/* Right: Search, Filters, Category Tabs & Paginated Grid */}
        <div className="lg:col-span-7 space-y-4">
          {/* Category Tabs */}
          <div className="flex flex-wrap gap-2">
            {AVATAR_CATEGORY_META.map((cat) => {
              const active = activeCategory === cat.key;
              const cnt = categoryCounts[cat.key] || 0;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.key);
                    setPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-2xl font-black text-xs border transition-all ${
                    active
                      ? 'bg-violet-600/30 border-cyan-400 text-cyan-300 shadow-neon-cyan'
                      : 'bg-[#13182E] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {cat.label} ({cnt})
                </button>
              );
            })}
          </div>

          {/* Search & Filter Row */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search 1,000+ avatars (Dragon, Cyber, Wolf, Mythic...)"
                className="sesa-input pl-10 text-xs"
              />
            </div>

            {activeCategory === 'CHARACTER' && (
              <select
                value={speciesFilter}
                onChange={(e) => {
                  setSpeciesFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by species"
                className="sesa-input sm:w-40 text-xs font-bold"
              >
                {SPECIES_FILTERS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Filter Pills + Pagination Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'OWNED', 'SHOP'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setFilterMode(mode);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-xl font-black border transition ${
                    filterMode === mode
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {mode === 'ALL'
                    ? 'All (Free First)'
                    : mode === 'OWNED'
                    ? 'My Wardrobe & Free (0 💎)'
                    : 'Diamond Shop'}
                </button>
              ))}
            </div>
            <span className="font-bold text-slate-400">
              Showing {items.length} of {totalItems.toLocaleString()} items
            </span>
          </div>

          {/* Items Grid */}
          {items.length === 0 ? (
            <div className="sesa-card p-8 text-center text-sm font-bold text-slate-400">
              No avatars matched your search. Try clearing filters!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {items.map((item) => {
                const previewConfig: EquippedAvatar = {
                  ...equipped,
                  [currentSlot]: item.assetKey,
                };
                const canAfford = diamondBalance >= item.priceDiamonds;
                const isBusy = busyItemId === item.id;

                return (
                  <div
                    key={item.id}
                    data-testid={`avatar-item-${item.code}`}
                    className={`sesa-card p-4 flex flex-col justify-between gap-4 transition-all ${
                      item.equipped
                        ? 'border-cyan-400/70 shadow-neon-cyan bg-[#17203F]'
                        : 'border-white/10 hover:border-violet-400/40'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <RobloxAvatar equipped={previewConfig} size={74} className="shrink-0" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                              RARITY_STYLES[item.rarity] || RARITY_STYLES.COMMON
                            }`}
                          >
                            {item.priceDiamonds === 0 ? 'FREE LOCAL' : item.rarity}
                          </span>
                          <span
                            className={`text-xs font-black ${
                              item.priceDiamonds === 0
                                ? 'text-emerald-300'
                                : item.owned
                                ? 'text-violet-300'
                                : 'text-cyan-300'
                            }`}
                          >
                            {item.priceDiamonds === 0
                              ? 'FREE'
                              : item.owned
                              ? 'OWNED'
                              : `${item.priceDiamonds.toLocaleString()} 💎`}
                          </span>
                        </div>
                        <h3 className="font-black text-white text-base leading-tight truncate">
                          {item.name}
                        </h3>
                        <p className="text-xs font-semibold text-slate-400 line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {item.equipped ? (
                      <button
                        type="button"
                        disabled
                        className="w-full py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-black text-xs inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-4 h-4" /> Equipped
                      </button>
                    ) : item.owned ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleEquip(item)}
                        className="btn-chunky w-full py-2.5 bg-gradient-to-r from-violet-600 to-cyan-500 hover:brightness-110 text-white shadow-chunky-purple text-xs"
                      >
                        {isBusy ? 'Equipping...' : item.priceDiamonds === 0 ? 'Equip Free Item' : 'Equip'}
                      </button>
                    ) : canAfford ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleBuy(item)}
                        className="btn-chunky w-full py-2.5 bg-gradient-to-r from-amber-400 to-cyan-300 hover:brightness-110 text-slate-950 shadow-chunky-yellow text-xs"
                      >
                        <Gem className="w-4 h-4" />
                        <span>{isBusy ? 'Unlocking...' : `Buy for ${item.priceDiamonds.toLocaleString()} 💎`}</span>
                      </button>
                    ) : (
                      <Link
                        to="/learn"
                        className="w-full py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-300 font-black text-xs inline-flex items-center justify-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5 text-amber-300" />
                        <span>Need {(item.priceDiamonds - diamondBalance).toLocaleString()} more 💎 • Play</span>
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-4 py-2 rounded-2xl bg-[#13182E] border border-white/10 text-xs font-black text-slate-200 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <span className="text-xs font-black text-slate-300">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-4 py-2 rounded-2xl bg-[#13182E] border border-white/10 text-xs font-black text-slate-200 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
