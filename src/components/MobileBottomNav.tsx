import React from 'react';
import { Clapperboard, Gamepad2, Home, MessageSquare, Plus, Wallet } from 'lucide-react';
import { AppTab, LanguageCode } from '../types';
import { getTranslations } from '../data/i18n';

interface MobileBottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenCreate: () => void;
  language: LanguageCode;
  unreadMessages?: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCreate,
  language,
  unreadMessages = 0,
}) => {
  const t = getTranslations(language);

  const leftTabs: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'feed', label: t.navFeed, icon: Home },
    { id: 'videos', label: t.navVideos, icon: Clapperboard },
  ];

  const rightTabs: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'messages', label: t.navMessages, icon: MessageSquare },
    { id: 'play', label: t.navPlay, icon: Gamepad2 },
    { id: 'wallet', label: t.navWallet, icon: Wallet },
  ];

  const renderTabButton = (tab: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.id || (tab.id === 'videos' && activeTab === 'live');
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onSelectTab(tab.id)}
        className={`relative flex flex-col items-center justify-center min-h-[44px] h-full rounded-xl transition-all duration-150 active:scale-95 focus-visible:outline-none ${
          isActive
            ? 'text-emerald-700 dark:text-emerald-400'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
        }`}
      >
        {isActive && (
          <span className="absolute top-0 w-6 h-0.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
        )}
        <Icon className="w-[19px] h-[19px]" />
        <span className="text-[10px] font-semibold tracking-tight mt-0.5 whitespace-nowrap">
          {tab.label}
        </span>
        {tab.id === 'messages' && unreadMessages > 0 && (
          <span className="absolute top-1.5 end-2 min-w-[15px] h-4 px-1 text-[9px] font-bold leading-4 text-center bg-amber-600 text-white rounded-md font-mono-tabular">
            {unreadMessages}
          </span>
        )}
      </button>
    );
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#F7F8FA]/95 dark:bg-[#07090D]/95 backdrop-blur-xl border-t border-zinc-200/80 dark:border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-6 h-full items-center px-1">
        {leftTabs.map(renderTabButton)}

        {/* Prominent Floating Center CREATE (+) Button */}
        <div className="flex flex-col items-center justify-center h-full">
          <button
            type="button"
            onClick={onOpenCreate}
            aria-label={t.createCta}
            className="-mt-5 w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white shadow-lg shadow-emerald-700/35 ring-4 ring-[#F7F8FA] dark:ring-[#07090D] flex items-center justify-center transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-emerald-400"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
          <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 leading-none">
            {t.createCta}
          </span>
        </div>

        {rightTabs.map(renderTabButton)}
      </div>
    </nav>
  );
};
