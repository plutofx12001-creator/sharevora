import React from 'react';
import { Bell, Plus, Search, User } from 'lucide-react';
import { AppTab, LanguageCode } from '../types';
import { TRANSLATIONS, getTranslations } from '../data/i18n';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenCreate: () => void;
  isSignedIn: boolean;
  userDisplayName?: string;
  unreadNotifications: number;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onPrimaryAction: () => void;
  language: LanguageCode;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenCreate,
  isSignedIn,
  userDisplayName,
  unreadNotifications,
  onOpenSearch,
  onOpenNotifications,
  onPrimaryAction,
  language,
}) => {
  const t = getTranslations(language) || TRANSLATIONS[language];

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'feed', label: t.navFeed },
    { id: 'videos', label: t.navVideos },
    { id: 'messages', label: t.navMessages },
    { id: 'play', label: t.navPlay },
    { id: 'wallet', label: t.navWallet },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#F7F8FA]/85 dark:bg-[#07090D]/85 backdrop-blur-xl border-b border-zinc-200/80 dark:border-white/[0.08]">
      <div className="max-w-7xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Geometric Brand Mark + Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('feed')}
          className="inline-flex items-center gap-2.5 min-h-[44px] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 flex items-center justify-center shadow-sm shadow-emerald-900/20">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 4v16M6 12l9-8M10 12l8 8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Koraa
          </span>
        </button>

        {/* Zone 2: 5 concise single-line text nav links (Desktop) */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative text-sm font-medium whitespace-nowrap shrink-0 min-h-[44px] flex items-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 inset-x-0 h-0.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action on Desktop / Compact Touch Icons on Mobile */}
        <div className="flex items-center gap-1 md:gap-3 shrink-0">
          <div className="flex md:hidden items-center gap-1">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={t.searchPlaceholder}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={t.notificationsTitle}
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-2 end-2 min-w-[16px] h-4 px-1 text-[10px] font-bold leading-4 text-center bg-amber-600 text-white rounded-md font-mono-tabular">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              aria-label={t.navProfile}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                activeTab === 'profile'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.06]'
              }`}
            >
              <User className="w-5 h-5" />
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>{t.createCta}</span>
            </button>
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-white/10 dark:hover:bg-white/15 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {isSignedIn ? (userDisplayName ? userDisplayName.split(' ')[0] : t.navProfile) : t.signInCta}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
