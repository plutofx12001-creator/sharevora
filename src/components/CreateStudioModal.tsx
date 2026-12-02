import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  FileText,
  FlipHorizontal,
  ImagePlus,
  Radio,
  Sparkles,
  Square,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  isVideoMediaUrl,
  readShortVideoToDataUrl,
} from '../lib/firebase';

type CreateMode =
  | 'menu'
  | 'record-video'
  | 'upload-video'
  | 'take-photo'
  | 'upload-photo'
  | 'text-post';

interface CreateStudioModalProps {
  open: boolean;
  isSignedIn: boolean;
  authorName: string;
  onClose: () => void;
  onRequireSignIn: () => void;
  onGoLive: () => void;
  onPublish: (input: {
    caption: string;
    category: string;
    region: string;
    kind: 'post' | 'short' | 'event';
    mediaUrl: string;
  }) => Promise<void>;
}

export const CreateStudioModal: React.FC<CreateStudioModalProps> = ({
  open,
  isSignedIn,
  authorName,
  onClose,
  onRequireSignIn,
  onGoLive,
  onPublish,
}) => {
  const [mode, setMode] = useState<CreateMode>('menu');
  const [showPreview, setShowPreview] = useState(false);

  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Music & Culture');
  const [region, setRegion] = useState('Nigeria');
  const [postKind, setPostKind] = useState<'post' | 'short' | 'event'>('post');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Camera & recorder state
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopCameraAndRecorder = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop race
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setRecording(false);
    setRecordSeconds(0);
  };

  useEffect(() => {
    if (!open) {
      stopCameraAndRecorder();
      setMode('menu');
      setShowPreview(false);
      setMediaError(null);
    }
    return () => {
      stopCameraAndRecorder();
    };
  }, [open]);

  const startLiveCamera = async (withAudio: boolean, preferredFacing = facingMode) => {
    stopCameraAndRecorder();
    setMediaError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: preferredFacing },
        audio: withAudio,
      });
      streamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
      setCameraReady(true);
    } catch {
      setMediaError(
        'Live camera permission is unavailable in this browser preview. Use the native Android camera button below to capture directly.'
      );
    }
  };

  const handleSelectMode = (next: CreateMode) => {
    setMediaError(null);
    setShowPreview(false);
    setMediaUrl('');
    setMode(next);
    if (next === 'record-video') {
      setPostKind('short');
      void startLiveCamera(true);
    } else if (next === 'upload-video') {
      setPostKind('short');
      stopCameraAndRecorder();
    } else if (next === 'take-photo') {
      setPostKind('post');
      void startLiveCamera(false);
    } else if (next === 'upload-photo' || next === 'text-post') {
      setPostKind('post');
      stopCameraAndRecorder();
    }
  };

  const handleToggleFacing = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    void startLiveCamera(mode === 'record-video', nextFacing);
  };

  const handleCapturePhoto = () => {
    const vid = videoPreviewRef.current;
    if (!vid || !vid.videoWidth || !vid.videoHeight) return;
    const maxDim = 880;
    const scale = Math.min(1, maxDim / Math.max(vid.videoWidth, vid.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vid.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(vid.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setMediaUrl(dataUrl);
    stopCameraAndRecorder();
    setShowPreview(true);
  };

  const handleStartRecording = () => {
    if (!streamRef.current) return;
    if (typeof MediaRecorder === 'undefined') {
      setMediaError('In-browser recording is unsupported here. Use the native camera capture button below.');
      return;
    }
    setMediaError(null);
    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';
    try {
      const rec = new MediaRecorder(streamRef.current, {
        mimeType,
        videoBitsPerSecond: 380000,
      });
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          if (result.length > 760000) {
            setMediaError(
              'Recorded clip exceeded 550 KB direct Firestore storage. Record a shorter 3-5 second clip or connect Firebase Storage / Mux for longer HD video.'
            );
            return;
          }
          setMediaUrl(result);
          setPostKind('short');
          setShowPreview(true);
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start(250);
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 6) {
            handleStopRecording();
            return 6;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setMediaError('Unable to start recorder. Use the Android native camera capture button below.');
    }
  };

  const handleStopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setRecording(false);
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 880, 180000);
      setMediaUrl(dataUrl);
      setPostKind('post');
      setShowPreview(true);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to process photo.');
    }
  };

  const handleVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError(null);
    try {
      const dataUrl = await readShortVideoToDataUrl(file);
      setMediaUrl(dataUrl);
      setPostKind('short');
      setShowPreview(true);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to load video.');
    }
  };

  const handlePublishFinal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (!caption.trim()) {
      setMediaError('Please add a caption or description before publishing.');
      return;
    }
    setPublishing(true);
    try {
      await onPublish({
        caption: caption.trim(),
        category,
        region,
        kind: postKind,
        mediaUrl: mediaUrl.trim(),
      });
      setCaption('');
      setMediaUrl('');
      setShowPreview(false);
      setMode('menu');
      onClose();
    } finally {
      setPublishing(false);
    }
  };

  if (!open) return null;

  const menuActions: {
    id: CreateMode | 'go-live';
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }[] = [
    {
      id: 'record-video',
      title: 'Record video',
      subtitle: 'Camera & mic short clip',
      icon: Video,
      accent: 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400',
    },
    {
      id: 'upload-video',
      title: 'Upload video',
      subtitle: 'Pick MP4/WebM or clip URL',
      icon: Upload,
      accent: 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400',
    },
    {
      id: 'take-photo',
      title: 'Take photo',
      subtitle: 'Instant camera snapshot',
      icon: Camera,
      accent: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    },
    {
      id: 'upload-photo',
      title: 'Upload photo',
      subtitle: 'Choose from device gallery',
      icon: ImagePlus,
      accent: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    },
    {
      id: 'text-post',
      title: 'Create text post',
      subtitle: 'Stories, updates or events',
      icon: FileText,
      accent: 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
    },
    {
      id: 'go-live',
      title: 'Go live',
      subtitle: 'Open Live Streaming Stage',
      icon: Radio,
      accent: 'bg-rose-600/10 text-rose-700 dark:text-rose-400',
    },
  ];

  const mediaIsVideo = isVideoMediaUrl(mediaUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Koraa Creation Studio"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="w-full max-w-lg koraa-surface rounded-t-3xl md:rounded-3xl p-5 md:p-6 max-h-[92dvh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {mode !== 'menu' && (
              <button
                type="button"
                onClick={() => {
                  stopCameraAndRecorder();
                  if (showPreview && mode !== 'text-post') {
                    setShowPreview(false);
                  } else {
                    setMode('menu');
                    setShowPreview(false);
                  }
                }}
                aria-label="Back to create menu"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl koraa-inset text-zinc-700 dark:text-zinc-200"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                {mode === 'menu'
                  ? 'Create on Koraa'
                  : showPreview
                  ? 'Preview & Publish'
                  : menuActions.find((m) => m.id === mode)?.title || 'Create'}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {mode === 'menu'
                  ? 'Photos, short videos, stories, or live broadcast'
                  : 'Preview your content carefully before publishing'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close create studio"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: 6-Action Creation Menu */}
        {mode === 'menu' && (
          <div className="grid grid-cols-2 gap-3 pb-2">
            {menuActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    if (act.id === 'go-live') {
                      onClose();
                      onGoLive();
                    } else {
                      handleSelectMode(act.id);
                    }
                  }}
                  className="min-h-[96px] p-4 rounded-2xl koraa-inset hover:border-emerald-600 text-left flex flex-col justify-between gap-2 transition-all active:scale-[0.98]"
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${act.accent}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
                      {act.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {act.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Step 2A: Record Video or Take Photo Camera Viewfinder */}
        {(mode === 'record-video' || mode === 'take-photo') && !showPreview && (
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden bg-black border border-zinc-800 aspect-[3/4] max-h-[360px] mx-auto flex items-center justify-center">
              <video
                ref={videoPreviewRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${cameraReady ? 'opacity-100' : 'opacity-20'}`}
              />
              {!cameraReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-white space-y-2">
                  <Camera className="w-8 h-8 text-zinc-400" />
                  <p className="text-xs text-zinc-300 max-w-xs">
                    {mediaError || 'Starting device camera preview...'}
                  </p>
                </div>
              )}

              {cameraReady && (
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                  {recording ? (
                    <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-mono-tabular font-semibold">
                      REC 00:0{recordSeconds} / 00:06
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md text-white text-[11px] font-medium">
                      {mode === 'record-video' ? 'Video Recorder' : 'Photo Viewfinder'}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleFacing}
                    aria-label="Flip camera"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-black/55 backdrop-blur-md text-white flex items-center justify-center"
                  >
                    <FlipHorizontal className="w-4 h-4" />
                  </button>
                </div>
              )}

              {cameraReady && (
                <div className="absolute bottom-4 inset-x-0 flex justify-center">
                  {mode === 'take-photo' ? (
                    <button
                      type="button"
                      onClick={handleCapturePhoto}
                      className="min-h-[52px] px-6 rounded-full bg-white text-zinc-950 text-xs font-bold shadow-lg flex items-center gap-2 active:scale-95"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Capture Photo</span>
                    </button>
                  ) : recording ? (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="min-h-[52px] px-6 rounded-full bg-rose-600 text-white text-xs font-bold shadow-lg flex items-center gap-2 active:scale-95"
                    >
                      <Square className="w-4 h-4 fill-current" />
                      <span>Stop &amp; Preview</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      className="min-h-[52px] px-6 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-lg flex items-center gap-2 active:scale-95"
                    >
                      <Video className="w-4 h-4" />
                      <span>Start Recording</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <label className="w-full min-h-[48px] px-4 rounded-xl koraa-inset border border-dashed border-emerald-600 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 cursor-pointer">
              {mode === 'record-video' ? <Video className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              <span>
                {mode === 'record-video'
                  ? 'Use Phone Camera App (Video Capture)'
                  : 'Use Phone Camera App (Take Photo)'}
              </span>
              <input
                type="file"
                accept={mode === 'record-video' ? 'video/*' : 'image/*'}
                capture="environment"
                onChange={mode === 'record-video' ? handleVideoFile : handlePhotoFile}
                className="hidden"
              />
            </label>

            {mediaError && <p className="text-xs text-amber-600 dark:text-amber-400">{mediaError}</p>}
          </div>
        )}

        {/* Step 2B: Upload Photo / Upload Video */}
        {(mode === 'upload-photo' || mode === 'upload-video') && !showPreview && (
          <div className="space-y-4">
            <label className="w-full min-h-[120px] p-5 rounded-2xl border border-dashed border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 flex flex-col items-center justify-center gap-2 text-center cursor-pointer">
              {mode === 'upload-video' ? (
                <Upload className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <ImagePlus className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
              )}
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                {mode === 'upload-video'
                  ? 'Tap to pick a video (.mp4 / .webm, up to 550 KB direct)'
                  : 'Tap to choose a photo from your phone or computer'}
              </span>
              <input
                type="file"
                accept={
                  mode === 'upload-video' ? 'video/mp4,video/webm,video/quicktime' : 'image/*'
                }
                onChange={mode === 'upload-video' ? handleVideoFile : handlePhotoFile}
                className="hidden"
              />
            </label>

            {mode === 'upload-video' && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Or paste a direct .mp4 / .webm video URL for larger clips
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={mediaUrl.startsWith('data:') ? '' : mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://example.com/video.mp4"
                    className="flex-1 min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    disabled={!mediaUrl.trim()}
                    onClick={() => setShowPreview(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    Preview
                  </button>
                </div>
              </div>
            )}

            {mediaError && <p className="text-xs text-rose-600 dark:text-rose-400">{mediaError}</p>}
          </div>
        )}

        {/* Step 2C & Step 3: Text Composer + Live Content Preview Before Publishing */}
        {(mode === 'text-post' || showPreview) && (
          <form onSubmit={handlePublishFinal} className="space-y-4">
            {/* Live Visual Preview Card */}
            <div className="rounded-2xl border border-zinc-200 dark:border-white/10 koraa-inset p-3.5 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Live Preview ({postKind === 'short' ? 'Vertical Video' : 'Social Feed'})</span>
                </span>
                <span className="text-zinc-500">{authorName || 'Creator'}</span>
              </div>

              {mediaUrl && (
                <div className="rounded-xl overflow-hidden bg-black max-h-[280px]">
                  {mediaIsVideo ? (
                    <video
                      src={mediaUrl}
                      controls
                      playsInline
                      className="w-full max-h-[280px] object-contain"
                    />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt="Upload preview"
                      className="w-full max-h-[280px] object-cover"
                    />
                  )}
                </div>
              )}

              <p className="text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap">
                {caption.trim() || 'Your caption preview will appear here...'}
              </p>
              <div className="text-[11px] text-zinc-500">
                {region} · {category}
              </div>
            </div>

            <textarea
              rows={3}
              required
              maxLength={1200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write your story, caption, or announcement..."
              className="w-full rounded-xl koraa-inset p-3 text-sm text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="Destination"
                value={postKind}
                onChange={(e) => setPostKind(e.target.value as 'post' | 'short' | 'event')}
                className="min-h-[42px] rounded-xl koraa-inset px-2 text-xs font-medium"
              >
                <option value="post">Feed Post</option>
                <option value="short">Vertical Video</option>
                <option value="event">Event</option>
              </select>
              <select
                aria-label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[42px] rounded-xl koraa-inset px-2 text-xs font-medium"
              >
                <option value="Music & Culture">Music &amp; Culture</option>
                <option value="Tech & Business">Tech &amp; Business</option>
                <option value="Fashion & Art">Fashion &amp; Art</option>
                <option value="Gaming">Gaming</option>
                <option value="Communities">Communities</option>
              </select>
              <select
                aria-label="Region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="min-h-[42px] rounded-xl koraa-inset px-2 text-xs font-medium"
              >
                <option value="Nigeria">Nigeria</option>
                <option value="Global">Global</option>
              </select>
            </div>

            {mediaError && <p className="text-xs text-rose-600">{mediaError}</p>}

            <button
              type="submit"
              disabled={publishing || !caption.trim()}
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {publishing
                  ? 'Publishing...'
                  : isSignedIn
                  ? 'Publish to Koraa'
                  : 'Sign In to Publish'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
