import React, { useState } from 'react';
import { Calendar, Check, Megaphone, Plus, Users, X } from 'lucide-react';
import { CommunityItem } from '../types';
import { ASSET_IMAGES } from '../data/showcase';
import { SafeImage } from './SafeImage';

interface CommunitiesAndBusinessProps {
  communities: CommunityItem[];
  joinedCommunityIds: Set<string>;
  currentUserId: string | null;
  onRequireSignIn: () => void;
  onToggleJoinCommunity: (community: CommunityItem) => Promise<void>;
  onCreateCommunity: (input: {
    name: string;
    description: string;
    category: string;
    region: string;
    nextEventTitle: string;
    nextEventDate: string;
  }) => Promise<void>;
  onOpenBusinessAds: () => void;
}

export const CommunitiesAndBusiness: React.FC<CommunitiesAndBusinessProps> = ({
  communities,
  joinedCommunityIds,
  currentUserId,
  onRequireSignIn,
  onToggleJoinCommunity,
  onCreateCommunity,
  onOpenBusinessAds,
}) => {
  const [rsvpIds, setRsvpIds] = useState<Set<string>>(new Set());
  const [createCommOpen, setCreateCommOpen] = useState(false);

  const [commName, setCommName] = useState('');
  const [commDesc, setCommDesc] = useState('');
  const [commCat, setCommCat] = useState('Tech & Business');
  const [commRegion, setCommRegion] = useState('Nigeria');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');

  const handleToggleRsvp = (commId: string) => {
    setRsvpIds((prev) => {
      const next = new Set(prev);
      if (next.has(commId)) next.delete(commId);
      else next.add(commId);
      return next;
    });
  };

  const handleCreateComm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!commName.trim() || !commDesc.trim()) return;
    await onCreateCommunity({
      name: commName.trim(),
      description: commDesc.trim(),
      category: commCat,
      region: commRegion,
      nextEventTitle: eventTitle.trim(),
      nextEventDate: eventDate.trim(),
    });
    setCreateCommOpen(false);
    setCommName('');
    setCommDesc('');
    setEventTitle('');
    setEventDate('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Nigeria &amp; Global Guilds · Interactive Events
          </div>
          <h1 className="font-display text-2xl md:text-[26px] font-bold text-zinc-950 dark:text-zinc-50">
            Communities &amp; Live Events
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            Join creator circles, RSVP to upcoming sessions, or launch your own regional community.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBusinessAds}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5"
          >
            <Megaphone className="w-4 h-4 text-amber-600" />
            <span>Business Ads</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateCommOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Create Community</span>
          </button>
        </div>
      </section>

      {/* Featured Collective */}
      <div className="koraa-surface rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-5 min-h-[210px]">
          <SafeImage
            src={ASSET_IMAGES.creatorsMeetup}
            alt="Global creators meetup"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-7 p-5 md:p-6 flex flex-col justify-between space-y-3">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Featured Hub · Lagos &amp; Worldwide
            </p>
            <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 mt-1">
              Koraa Pan-African Creator Collective
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
              Weekly workshops on short-form storytelling, studio production, cross-border monetization, and indie game design.
            </p>
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            Open to all verified personal, creator, and business accounts.
          </div>
        </div>
      </div>

      {/* Community Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {communities.map((comm) => {
          const joined = joinedCommunityIds.has(comm.id);
          const rsvped = rsvpIds.has(comm.id);
          return (
            <article
              key={comm.id}
              className="koraa-surface rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {comm.category} · {comm.region} ·{' '}
                  <span className="font-mono-tabular">{comm.membersCount.toLocaleString()}</span> members
                </p>
                <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                  {comm.name}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {comm.description}
                </p>
              </div>

              {comm.nextEventTitle && (
                <div className="koraa-inset rounded-xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate">{comm.nextEventTitle}</span>
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {comm.nextEventDate || 'Upcoming'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleRsvp(comm.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                      rsvped
                        ? 'bg-emerald-700 text-white'
                        : 'border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {rsvped ? 'RSVP’d' : 'RSVP'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onToggleJoinCommunity(comm)}
                className={`w-full min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  joined
                    ? 'bg-zinc-100 dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                {joined ? <Check className="w-4 h-4" /> : <Users className="w-4 h-4" />}
                <span>{joined ? 'Joined Community' : 'Join Community'}</span>
              </button>
            </article>
          );
        })}
      </div>

      {/* Create Community Modal */}
      {createCommOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Create New Community
              </h3>
              <button
                type="button"
                onClick={() => setCreateCommOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateComm} className="space-y-3">
              <input
                type="text"
                value={commName}
                onChange={(e) => setCommName(e.target.value)}
                required
                maxLength={80}
                placeholder="Community Name"
                className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-sm text-zinc-950 dark:text-zinc-100"
              />
              <textarea
                value={commDesc}
                onChange={(e) => setCommDesc(e.target.value)}
                required
                rows={3}
                maxLength={400}
                placeholder="What brings members together?"
                className="w-full rounded-xl koraa-inset p-3 text-sm text-zinc-950 dark:text-zinc-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={commCat}
                  onChange={(e) => setCommCat(e.target.value)}
                  placeholder="Category"
                  className="min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
                />
                <input
                  type="text"
                  value={commRegion}
                  onChange={(e) => setCommRegion(e.target.value)}
                  placeholder="Region (e.g. Nigeria)"
                  className="min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="First event title (optional)"
                  className="min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
                />
                <input
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="Schedule (e.g. Sat 6pm)"
                  className="min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                Launch Community
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
