import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Gift,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Radio,
  Share2,
  Upload,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { CommentItem, LanguageCode, PostItem } from '../types';
import { getTranslations } from '../data/i18n';
import { isVideoMediaUrl, readShortVideoToDataUrl } from '../lib/firebase';
import { COUNTRIES_CATALOG, formatLocaleNumber, getCountryFlag } from '../lib/global';
import { SafeImage } from './SafeImage';

interface ShortsAndLiveProps {
  shorts: PostItem[];
  commentsByPost: Record<string, CommentItem[]>;
  likedPostIds: Set<string>;
  followedUserIds: Set<string>;
  currentUserId: string | null;
  language?: LanguageCode;
  dataSaver?: boolean;
  userCountry?: string;
  onRequireSignIn: () => void;
  onCreateShort: (input: {
    caption: string;
    category: string;
    region: string;
    mediaUrl: string;
  }) => Promise<void>;
  onToggleLike: (post: PostItem) => Promise<void>;
  onAddComment: (post: PostItem, text: string) => Promise<void>;
  onLoadComments: (postId: string) => void;
  onSharePost: (post: PostItem) => Promise<void>;
  onToggleFollow: (targetUid: string, targetName: string) => Promise<void>;
  onOpenLive: () => void;
  onViewProfile: (authorId: string) => void;
}

const GIFT_TIERS = [
  { id: 'kora', name: 'Kora Note', ngn: 250, usd: 0.15 },
  { id: 'palm', name: 'Palm Crown', ngn: 1000, usd: 0.62 },
  { id: 'lagos', name: 'Lagos Star', ngn: 5000, usd: 3.1 },
  { id: 'drum', name: 'Golden Drum', ngn: 15000, usd: 9.25 },
];

export const ShortsAndLive: React.FC<ShortsAndLiveProps> = ({
  shorts,
  commentsByPost,
  likedPostIds,
  followedUserIds,
  currentUserId,
  language = 'en',
  dataSaver = false,
  userCountry = 'Nigeria',
  onRequireSignIn,
  onCreateShort,
  onToggleLike,
  onAddComment,
  onLoadComments,
  onSharePost,
  onToggleFollow,
  onOpenLive,
  onViewProfile,
}) => {
  const t = getTranslations(language);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(!dataSaver);
  const [soundOn, setSoundOn] = useState(false);
  const [drawerPost, setDrawerPost] = useState<PostItem | null>(null);
  const [commentText, setCommentText] = useState('');
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftNotice, setGiftNotice] = useState<string | null>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Music & Culture');
  const [uploadRegion, setUploadRegion] = useState(userCountry || 'Global');
  const [uploadMediaUrl, setUploadMediaUrl] = useState('');
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const videoElsRef = useRef<(HTMLVideoElement | null)[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const grooveTimerRef = useRef<number | null>(null);

  const currentShort = shorts[activeIndex] || shorts[0];
  const currentIsVideo = currentShort ? isVideoMediaUrl(currentShort.mediaUrl) : false;

  // Track which vertical video slide is snapped into view
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxAttr = entry.target.getAttribute('data-index');
            if (idxAttr !== null) {
              const idx = Number(idxAttr);
              if (Number.isFinite(idx)) {
                setActiveIndex(idx);
                setIsPlaying(!dataSaver);
              }
            }
          }
        });
      },
      { root: container, threshold: [0.6] }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [shorts.length, dataSaver]);

  // Play only the active video slide
  useEffect(() => {
    videoElsRef.current.forEach((vid, idx) => {
      if (!vid) return;
      if (idx === activeIndex && isPlaying) {
        void vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, isPlaying, shorts.length]);

  // Ambient groove for photo-based showcase shorts when Sound On is toggled
  useEffect(() => {
    if (!soundOn || !isPlaying || currentIsVideo) {
      if (grooveTimerRef.current) {
        window.clearInterval(grooveTimerRef.current);
        grooveTimerRef.current = null;
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const notes = [220, 261.63, 329.63, 392.0, 329.63, 293.66];
    let step = 0;
    const playStep = () => {
      if (!audioCtxRef.current) return;
      const osc = audioCtxRef.current.createOscillator();
      const gain = audioCtxRef.current.createGain();
      osc.type = 'triangle';
      osc.frequency.value = notes[step % notes.length];
      gain.gain.setValueAtTime(0.04, audioCtxRef.current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtxRef.current.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtxRef.current.destination);
      osc.start();
      osc.stop(audioCtxRef.current.currentTime + 0.36);
      step += 1;
    };

    playStep();
    grooveTimerRef.current = window.setInterval(playStep, 420);

    return () => {
      if (grooveTimerRef.current) {
        window.clearInterval(grooveTimerRef.current);
        grooveTimerRef.current = null;
      }
    };
  }, [soundOn, isPlaying, currentIsVideo]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
  }, []);

  const scrollToSlide = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(shorts.length - 1, targetIdx));
    const el = slideRefs.current[clamped];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      setActiveIndex(clamped);
    }
  };

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadErr(null);
    try {
      const dataUrl = await readShortVideoToDataUrl(file);
      setUploadMediaUrl(dataUrl);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Unable to load video file.');
    }
  };

  const handlePublishShort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!uploadCaption.trim() || !uploadMediaUrl.trim()) {
      setUploadErr('Please add a caption and upload a clip or paste an MP4/WebM URL.');
      return;
    }
    setUploading(true);
    try {
      await onCreateShort({
        caption: uploadCaption.trim(),
        category: uploadCategory,
        region: uploadRegion,
        mediaUrl: uploadMediaUrl.trim(),
      });
      setUploadOpen(false);
      setUploadCaption('');
      setUploadMediaUrl('');
      scrollToSlide(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Compact Header Toolbar */}
      <section className="koraa-surface rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-zinc-50 inline-flex items-center gap-2">
            <span>{t.navVideos} ({shorts.length})</span>
            {dataSaver && (
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5" />
                <span>{t.dataSaverLabel}</span>
              </span>
            )}
          </h1>
          <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">
            {dataSaver
              ? 'Data-Saving Mode active · Tap any video slide to load and play'
              : 'Scroll vertically for clips · Tap creator handles to view profiles'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenLive}
            className="min-h-[40px] px-3.5 rounded-xl koraa-inset text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-rose-500 inline-flex items-center gap-1.5 transition-colors"
          >
            <Radio className="w-4 h-4 text-rose-600" />
            <span>{t.liveStageBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!currentUserId) {
                onRequireSignIn();
                return;
              }
              setUploadOpen(true);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.createCta}</span>
          </button>
        </div>
      </section>

      {/* Full-Height Vertical Snap-Scroll Video Feed */}
      {shorts.length > 0 ? (
        <div className="relative mx-auto w-full max-w-[460px]">
          <div
            ref={scrollContainerRef}
            className="h-[calc(100dvh-215px)] min-h-[520px] max-h-[780px] overflow-y-scroll snap-y snap-mandatory no-scrollbar rounded-3xl bg-black border border-zinc-800 shadow-2xl"
          >
            {shorts.map((short, idx) => {
              const isVideo = isVideoMediaUrl(short.mediaUrl);
              const isCurrent = idx === activeIndex;
              const liked = likedPostIds.has(short.id);
              const following = followedUserIds.has(short.authorId);

              return (
                <div
                  key={short.id}
                  ref={(el) => {
                    slideRefs.current[idx] = el;
                  }}
                  data-index={idx}
                  className="relative w-full h-full snap-start snap-always shrink-0 overflow-hidden bg-black"
                >
                  {/* Media Layer */}
                  <div
                    onClick={() => setIsPlaying((p) => !p)}
                    className="absolute inset-0 cursor-pointer"
                  >
                    {isVideo ? (
                      <video
                        ref={(el) => {
                          videoElsRef.current[idx] = el;
                        }}
                        src={short.mediaUrl}
                        loop
                        playsInline
                        preload={dataSaver ? 'none' : 'metadata'}
                        muted={!soundOn}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <SafeImage
                        src={short.mediaUrl}
                        alt={short.caption}
                        className={`w-full h-full object-cover transition-transform duration-700 ${
                          isCurrent && isPlaying ? 'animate-ken-burns' : 'scale-100'
                        }`}
                      />
                    )}
                  </div>

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/40" />

                  {/* Top Controls */}
                  <div className="absolute top-4 inset-x-4 flex items-center justify-between z-10">
                    <button
                      type="button"
                      onClick={() => setSoundOn((s) => !s)}
                      aria-label={soundOn ? 'Mute audio' : 'Play audio'}
                      className="min-h-[42px] px-3 rounded-xl bg-black/55 backdrop-blur-md text-white text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                      <span>{soundOn ? 'Sound On' : 'Muted'}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <span className="px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md text-white text-[11px] font-mono-tabular me-1">
                        {idx + 1}/{shorts.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => scrollToSlide(idx - 1)}
                        disabled={idx === 0}
                        aria-label="Previous video"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-black/55 disabled:opacity-40 backdrop-blur-md text-white"
                      >
                        <ChevronUp className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollToSlide(idx + 1)}
                        disabled={idx === shorts.length - 1}
                        aria-label="Next video"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-black/55 disabled:opacity-40 backdrop-blur-md text-white"
                      >
                        <ChevronDown className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {isCurrent && !isPlaying && (
                    <button
                      type="button"
                      onClick={() => setIsPlaying(true)}
                      aria-label="Resume video"
                      className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center z-10"
                    >
                      <Play className="w-7 h-7 fill-current ms-0.5" />
                    </button>
                  )}

                  {/* End Action Rail */}
                  <div className="absolute end-3 bottom-24 z-10 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleLike(short)}
                      className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center text-white"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md ${
                          liked ? 'bg-rose-600' : 'bg-black/55'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
                      </span>
                      <span className="text-[11px] font-mono-tabular mt-1">
                        {formatLocaleNumber(short.likesCount, language)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDrawerPost(short);
                        onLoadComments(short.id);
                      }}
                      className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center">
                        <MessageCircle className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-mono-tabular mt-1">
                        {formatLocaleNumber(short.commentsCount, language)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setGiftOpen(true)}
                      className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-amber-600/90 backdrop-blur-md flex items-center justify-center">
                        <Gift className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] mt-1">Gift</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSharePost(short)}
                      className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center">
                        <Share2 className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-mono-tabular mt-1">
                        {formatLocaleNumber(short.sharesCount, language)}
                      </span>
                    </button>
                  </div>

                  {/* Bottom Creator Info Overlay */}
                  <div className="absolute start-4 end-16 bottom-5 z-10 text-white space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onViewProfile(short.authorId)}
                        className="text-start inline-flex items-center gap-1.5 hover:underline"
                      >
                        <span className="text-sm font-bold">{short.authorName}</span>
                        <span className="text-xs text-white/80">@{short.authorHandle}</span>
                      </button>

                      {currentUserId !== short.authorId && (
                        <button
                          type="button"
                          onClick={() => onToggleFollow(short.authorId, short.authorName)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-md text-xs font-semibold inline-flex items-center gap-1"
                        >
                          {following ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{t.followingCta}</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>{t.followCta}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-white/95 leading-snug line-clamp-3">
                      {short.caption}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-white/75">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="inline-flex items-center gap-1"
                      >
                        {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        <span>
                          {short.audioTitle ||
                            `${getCountryFlag(short.region)} ${short.region} · ${short.category}`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="koraa-surface rounded-2xl p-8 text-center text-sm text-zinc-500">
          No vertical videos available yet. Tap Create (+) or Upload Video to share the first clip!
        </div>
      )}

      {/* Upload Short Video Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Upload Short Video
              </h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublishShort} className="space-y-3">
              <label className="w-full min-h-[52px] px-4 rounded-xl border border-dashed border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Choose Video File (.mp4 / .webm, up to 550 KB)</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={handleVideoFileSelect}
                  className="hidden"
                />
              </label>

              <input
                type="url"
                value={uploadMediaUrl.startsWith('data:') ? '' : uploadMediaUrl}
                onChange={(e) => setUploadMediaUrl(e.target.value)}
                placeholder="Or paste a direct .mp4 / .webm video URL"
                className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
              />

              {uploadMediaUrl && isVideoMediaUrl(uploadMediaUrl) && (
                <video
                  src={uploadMediaUrl}
                  controls
                  playsInline
                  className="w-full max-h-[180px] rounded-xl bg-black object-contain"
                />
              )}

              <textarea
                rows={2}
                required
                maxLength={1200}
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Write a caption for your short video..."
                className="w-full rounded-xl koraa-inset p-3 text-sm text-zinc-950 dark:text-zinc-100"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="min-h-[44px] rounded-xl koraa-inset px-2.5 text-xs"
                >
                  <option value="Music & Culture">Music &amp; Culture</option>
                  <option value="Tech & Business">Tech &amp; Business</option>
                  <option value="Fashion & Art">Fashion &amp; Art</option>
                  <option value="Gaming">Gaming</option>
                </select>
                <select
                  value={uploadRegion}
                  onChange={(e) => setUploadRegion(e.target.value)}
                  className="min-h-[44px] rounded-xl koraa-inset px-2.5 text-xs"
                >
                  <option value="Global">🌍 Global</option>
                  {COUNTRIES_CATALOG.map((c) => (
                    <option key={c.iso2} value={c.name}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {uploadErr && <p className="text-xs text-rose-600">{uploadErr}</p>}

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Short clips up to 550 KB save directly to Firestore; longer HD video files require Firebase Storage or Mux integration.
              </p>

              <button
                type="submit"
                disabled={uploading}
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                {uploading ? 'Uploading...' : 'Publish Short Video'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Short Comments Bottom Sheet */}
      {drawerPost && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center">
          <div className="w-full max-w-md koraa-surface rounded-t-3xl md:rounded-2xl p-5 max-h-[75vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-white/10">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                Comments · {drawerPost.commentsCount}
              </h3>
              <button
                type="button"
                onClick={() => setDrawerPost(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-3">
              {(commentsByPost[drawerPost.id] || []).length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Be the first to comment on this video.
                </p>
              ) : (
                (commentsByPost[drawerPost.id] || []).map((c) => (
                  <div key={c.id} className="text-xs space-y-0.5">
                    <span className="font-semibold text-zinc-950 dark:text-zinc-100 me-1.5">
                      {c.authorName}
                    </span>
                    <p className="text-zinc-700 dark:text-zinc-300">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!currentUserId) {
                  onRequireSignIn();
                  return;
                }
                if (!commentText.trim()) return;
                await onAddComment(drawerPost, commentText.trim());
                setCommentText('');
              }}
              className="pt-3 border-t border-zinc-200 dark:border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Virtual Gift Transparency Modal */}
      {giftOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Virtual Creator Gifts (Demo Preview)
              </h3>
              <button
                type="button"
                onClick={() => {
                  setGiftOpen(false);
                  setGiftNotice(null);
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              No fake transactions are processed. Real-money gift coin purchases require Paystack, Flutterwave, or Stripe payment integration.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {GIFT_TIERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() =>
                    setGiftNotice(
                      `Demo preview selected: ${g.name} (₦${g.ngn.toLocaleString()} / $${g.usd.toFixed(2)}). Connect Paystack or Stripe in Wallet to process live gifts.`
                    )
                  }
                  className="min-h-[60px] p-3 rounded-xl koraa-inset hover:border-amber-500 text-left transition-colors"
                >
                  <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                    {g.name}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-zinc-500 dark:text-zinc-400 mt-0.5">
                    ₦{g.ngn.toLocaleString()} · ${g.usd.toFixed(2)}
                  </div>
                </button>
              ))}
            </div>

            {giftNotice && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-900 dark:text-amber-200">
                {giftNotice}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
