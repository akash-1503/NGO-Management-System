"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  Camera,
  Heart,
  Image as ImageIcon,
  Play,
  X,
  ChevronLeft,
  ChevronRight,
  Leaf,
  LoaderCircle,
  Video,
} from "lucide-react";

type GalleryMedia = {
  id: string;
  url: string;
  type: "IMAGE" | "VIDEO";
  caption?: string | null;
};

type GalleryPost = {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  createdAt?: string;
  coverImage?: string | null;
  media?: GalleryMedia[];
};

// ============================================================================
// SOCIAL LINKS (change the link / handle here only, it updates everywhere)
// ============================================================================

const INSTAGRAM_URL = "https://www.instagram.com/nishkam.samarpan";
const INSTAGRAM_HANDLE = "@nishkam.samarpan";

// Instagram logo as a small inline icon (works with every lucide-react version,
// because newer versions of lucide-react removed brand icons)
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

// ============================================================================
// PURE HELPERS (moved outside the component so they are not re-created on
// every render, which also keeps the memoized cards from re-rendering)
// ============================================================================

function getPostMedia(post: GalleryPost): GalleryMedia[] {
  return post.media ?? [];
}

function getCover(post: GalleryPost): string | null {
  return (
    post.coverImage ??
    getPostMedia(post).find((item) => item.type === "IMAGE")?.url ??
    getPostMedia(post)[0]?.url ??
    null
  );
}

function getMedia(post: GalleryPost): GalleryMedia | null {
  return (
    getPostMedia(post)[0] ??
    (post.coverImage
      ? {
        id: post.id,
        url: post.coverImage,
        type: "IMAGE" as const,
        caption: post.title,
      }
      : null)
  );
}

// Reusable animation variants (same as About page)
const fadeUpVariant = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.15 } },
};

// ============================================================================
// STORY CARD (memoized: opening / closing the dialog no longer re-renders
// every card, which was a main cause of the lag)
// ============================================================================

type StoryCardProps = {
  post: GalleryPost;
  isFeatured: boolean;
  isOnlyPost: boolean;
  onOpenMedia: (media: GalleryMedia) => void;
  onOpenStory: (post: GalleryPost) => void;
};

const StoryCard = memo(function StoryCard({
  post,
  isFeatured,
  isOnlyPost,
  onOpenMedia,
  onOpenStory,
}: StoryCardProps) {
  const cover = getCover(post);
  const video = getPostMedia(post).some((item) => item.type === "VIDEO");

  return (
    <motion.article
      variants={fadeUpVariant}
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl sm:rounded-3xl border border-gray-200/80 bg-white/90 shadow-[0_8px_30px_rgba(0,0,0,0.03)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-green-300 hover:shadow-lg ${isOnlyPost ? "lg:col-start-2" : ""
        }`}
    >
      <div className="absolute -right-10 -top-10 z-10 h-32 w-32 rounded-full bg-green-50 blur-2xl transition-colors group-hover:bg-green-100 pointer-events-none"></div>

      <button
        onClick={() => {
          const media = getMedia(post);
          if (media) onOpenMedia(media);
        }}
        className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden bg-gray-100 text-left"
        aria-label={`View ${post.title}`}
      >
        {cover ? (
          <Image
            src={cover}
            alt={post.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-400">
            <ImageIcon className="h-10 w-10" />
          </div>
        )}

        {isFeatured && (
          <span className="absolute left-4 top-4 z-10 rounded-full bg-orange-500 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-white shadow-md">
            Featured story
          </span>
        )}


      </button>

      <div className="relative z-10 flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-green-100/80 border border-green-200/60 px-3 py-1.5 text-xs font-bold text-[#16A34A]">
            {post.category || "Community"}
          </span>
          {post.createdAt && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-gray-400">
              <CalendarDays className="h-3.5 w-3.5" />
              {new Date(post.createdAt).toLocaleDateString(
                "en-IN",
                { day: "numeric", month: "short", year: "numeric" }
              )}
            </span>
          )}
        </div>

        {/* STEP 5 — media type indicator */}
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-gray-400">
          {post.media?.some((item) => item.type === "VIDEO") ? (
            <>
              <Video className="h-3.5 w-3.5" />
              <span>Photos &amp; Videos</span>
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5" />
              <span>Photo Story</span>
            </>
          )}
        </div>

        {/* Fixed-height title + description so every card lines up in the grid */}
        <h3 className="mt-4 line-clamp-2 min-h-[3.1rem] text-lg font-black leading-snug text-gray-900 transition-colors group-hover:text-[#16A34A]">
          {post.title}
        </h3>
        <p className="mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-gray-600 font-medium">
          {post.description || "A glimpse into our community work."}
        </p>

        {/* STEP 2 — Watch Story button (glass style, pinned to the bottom of every card) */}
        <div className="mt-auto pt-6">
          <button
            type="button"
            onClick={() => onOpenStory(post)}
            className="
              inline-flex min-h-[48px] w-full items-center justify-center gap-2
              rounded-xl border border-green-600/25 bg-green-500/10
              px-5 py-3.5 text-sm font-bold text-[#15803d]
              shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_4px_16px_rgba(22,163,74,0.10)]
              backdrop-blur-md
              transition-colors duration-200
              hover:border-green-600/40 hover:bg-green-500/20
              active:scale-[0.98]
              focus:outline-none focus-visible:ring-2
              focus-visible:ring-green-500 focus-visible:ring-offset-2
            "
          >
            <Play className="h-4 w-4 fill-current" />
            Watch Story
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </motion.article>
  );
});

// ============================================================================
// STORY DIALOG (own component: media is mounted only after the opening
// animation, no backdrop blur, and videos do not preload -> no lag)
// ============================================================================

type StoryDialogProps = {
  story: GalleryPost;
  onClose: () => void;
};

function StoryDialog({ story, onClose }: StoryDialogProps) {
  // Heavy media (many images / videos) is mounted after the dialog has opened
  const [mediaReady, setMediaReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMediaReady(true), 250);
    return () => window.clearTimeout(timer);
  }, []);

  // STEP 4 — Escape key closes the story dialog + background scroll is locked while it is open
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  const cover = getCover(story);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-gray-950/70 p-3 sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 16 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-dialog-title"
        style={{ willChange: "transform, opacity" }}
        className="relative flex max-h-[calc(100dvh-1.5rem)] sm:max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl sm:rounded-3xl border border-white/60 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 bg-white px-4 py-3 sm:px-7 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-100 text-[#16A34A]">
              <Heart className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <p className="truncate text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.15em] text-[#16A34A]">
                Nishkam Samarpan Foundation
              </p>
              <p className="text-xs text-gray-500">
                Stories of hope and change
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close story details"
            className="flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">

          {/* Cover Image */}
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-gray-100">
            {cover ? (
              <Image
                src={cover}
                alt={story.title}
                fill
                priority
                unoptimized
                sizes="(max-width: 768px) 100vw, 768px"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <ImageIcon className="h-16 w-16 text-gray-300" />
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

            <div className="absolute bottom-4 left-4">
              <span className="rounded-full border border-white/30 bg-white/90 px-4 py-2 text-xs font-bold text-[#15803d] shadow-lg">
                {story.category || "Community"}
              </span>
            </div>
          </div>

          {/* Story Information */}
          <div className="space-y-5 sm:space-y-6 p-4 sm:p-8">

            {/* Date */}
            {story.createdAt && (
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-500">
                <CalendarDays className="h-4 w-4 text-[#16A34A]" />
                {new Date(story.createdAt).toLocaleDateString(
                  "en-IN",
                  {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }
                )}
              </div>
            )}

            {/* Title */}
            <div>
              <h2
                id="story-dialog-title"
                className="text-2xl font-black leading-tight tracking-tight text-gray-900 sm:text-3xl break-words"
              >
                {story.title}
              </h2>

              <div className="mt-4 h-1 w-16 rounded-full bg-gradient-to-r from-[#16A34A] to-orange-400" />
            </div>

            {/* Description */}
            <section>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-gray-900">
                <Leaf className="h-4 w-4 text-[#16A34A]" />
                Our Story
              </h3>

              <p className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-sm leading-7 text-gray-700 sm:p-5 sm:text-base whitespace-pre-line break-words">
                {story.description ||
                  "Discover the work and activities of Nishkam Samarpan Foundation."}
              </p>
            </section>

            {/* Story Media (mounted after the opening animation) */}
            {story.media && story.media.length > 0 && (
              <section>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-gray-900">
                    <Camera className="h-4 w-4 text-[#16A34A]" />
                    Moments From This Story
                  </h3>

                  <span className="text-xs font-semibold text-gray-400">
                    {story.media.length} media
                  </span>
                </div>

                {mediaReady ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {story.media.map((media) => (
                      <div
                        key={media.id}
                        className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-gray-50"
                      >
                        {media.type === "VIDEO" ? (
                          <video
                            src={media.url}
                            controls
                            playsInline
                            preload="none"
                            className="aspect-video w-full bg-black object-contain"
                          />
                        ) : (
                          <div className="relative aspect-[4/3] w-full bg-gray-100">
                            <Image
                              src={media.url}
                              alt={`${story.title} photograph`}
                              fill
                              unoptimized
                              loading="lazy"
                              sizes="(max-width: 640px) 100vw, 350px"
                              className="object-cover"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {story.media.slice(0, 2).map((media) => (
                      <div
                        key={media.id}
                        className="aspect-[4/3] w-full animate-pulse rounded-2xl bg-gray-100"
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Closing Message */}
            <div className="rounded-2xl border border-green-100 bg-green-50/70 p-4">
              <p className="text-sm font-semibold leading-6 text-green-800">
                Every act of kindness creates a positive change.
                Thank you for being part of our journey.
              </p>
            </div>
          </div>
        </div>

        {/* Fixed Footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-100 bg-white px-4 py-3 sm:px-7 sm:py-4">
          <span className="hidden text-xs font-medium text-gray-400 sm:block">
            Nishkam Samarpan Foundation
          </span>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] w-full rounded-xl border border-green-600/25 bg-green-500/10 px-6 py-3 text-sm font-bold text-[#15803d] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] transition-colors hover:bg-green-500/20 sm:w-auto"
          >
            Close Story
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}


export default function GalleryPage() {
  const [posts, setPosts] = useState<GalleryPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCategory, setActiveCategory] = useState("All Stories");
  const [activeMedia, setActiveMedia] = useState<GalleryMedia | null>(null);
  // STEP 1 — selected story (controls the new complete story dialog)
  const [selectedStory, setSelectedStory] =
    useState<GalleryPost | null>(null);
  const [search, setSearch] = useState("");

  // Stable handlers so memoized cards do not re-render
  const handleOpenStory = useCallback((post: GalleryPost) => {
    setSelectedStory(post);
  }, []);

  const handleCloseStory = useCallback(() => {
    setSelectedStory(null);
  }, []);

  const handleOpenMedia = useCallback((media: GalleryMedia) => {
    setActiveMedia(media);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadGallery() {
      try {
        setLoading(true);
        setError("");

        // Change this URL if your existing public gallery API uses another route.

        const response = await fetch("/api/gallery", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load gallery stories."
          );
        }

        const items = result.data?.gallery;

        if (!Array.isArray(items)) {
          throw new Error(
            "The gallery API did not return a valid list of posts."
          );
        }

        const normalizedPosts: GalleryPost[] = items.map((post: any) => ({
          id: post.id,
          title: post.title,
          description: post.description ?? null,
          category: post.category ?? null,
          createdAt: post.createdAt ?? post.date ?? undefined,
          coverImage: post.coverImage ?? post.thumbnailUrl ?? null,
          media: (post.media ?? []).map((item: any) => ({
            id: item.id,
            url: item.mediaUrl,
            type: item.mediaType,
            caption: post.title,
          })),
        }));

        if (!cancelled) {
          setPosts(normalizedPosts);
        }

      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load gallery stories."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadGallery();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchesCategory =
        activeCategory === "All Stories" ||
        post.category?.toLowerCase() === activeCategory.toLowerCase();

      const matchesSearch =
        !search ||
        post.title.toLowerCase().includes(search.toLowerCase()) ||
        post.description?.toLowerCase().includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [posts, activeCategory, search]);

  // Arrange the latest story in the center of the first row.
  // Keep the newest story in the center of the first row.
  const displayPosts = useMemo(() => {
    if (filteredPosts.length <= 1) {
      return filteredPosts;
    }

    if (filteredPosts.length === 2) {
      return [filteredPosts[1], filteredPosts[0]];
    }

    return [
      filteredPosts[1],
      filteredPosts[0],
      filteredPosts[2],
      ...filteredPosts.slice(3),
    ];
  }, [filteredPosts]);

  // First post is still the "featured" one, but it now sits in the same grid, same size as the others
  const featuredPost = filteredPosts[0];

  return (
    <main className="w-full min-w-0 min-h-screen bg-[#f8fafc] flex flex-col relative overflow-hidden font-sans text-gray-800">

      {/* --- BACKGROUND GRAPHICS & CRAFTS (FIXED FOR SCROLL DEPTH) --- */}
      {/* Orbs now use radial gradients instead of huge CSS blur filters, which are very expensive to repaint */}
      <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden">

        {/* Subtle Ambient Orbs */}
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          style={{ willChange: "transform, opacity" }}
          className="absolute top-[-10%] right-[-5%] w-[320px] h-[320px] sm:w-[560px] sm:h-[560px] rounded-full bg-[radial-gradient(circle,rgba(187,247,208,0.55)_0%,rgba(187,247,208,0)_70%)]"
        />
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.7, 0.4] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          style={{ willChange: "transform, opacity" }}
          className="absolute bottom-[-10%] left-[-10%] w-[360px] h-[360px] sm:w-[680px] sm:h-[680px] rounded-full bg-[radial-gradient(circle,rgba(203,213,225,0.55)_0%,rgba(203,213,225,0)_70%)]"
        />

        {/* Professional Dotted Trail */}
        <svg className="absolute w-full h-full z-0 pointer-events-none" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <path
            d="M -50 1050 Q 450 550 1050 -50"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            strokeLinecap="round"
            opacity="0.5"
          />
        </svg>

        {/* Flying Orange Paper Craft */}
        <motion.div
          animate={{ y: [0, -12, 0], x: [0, 12, 0], rotate: [15, 20, 15] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[15%] left-[4%] lg:left-[8%]"
        >
          <svg width="45" height="45" viewBox="0 0 24 24" fill="none" className="drop-shadow-xl transform rotate-[-20deg] opacity-70">
            <path d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z" fill="#fb923c" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z" fill="#f97316" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L9.5 13.5L9.5 19L12 16Z" fill="#c2410c" />
          </svg>
        </motion.div>

        {/* Small Green Accent Craft */}
        <motion.div
          animate={{ y: [0, 10, 0], rotate: [45, 40, 45] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute bottom-[20%] right-[5%] lg:right-[8%]"
        >
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" className="drop-shadow-md opacity-60">
            <path d="M22 2L11 13" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 2L15 22L11 13L2 9L22 2Z" fill="#22c55e" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.div>
      </div>

      {/* --- PAGE CONTENT (SCROLLABLE) --- */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 md:pb-20 pt-6 sm:pt-10 space-y-16 md:space-y-24 lg:space-y-32">

        {/* Hero */}
        <motion.section
          initial="hidden"
          animate="visible"
          variants={staggerContainer}
          className="grid items-center gap-8 lg:gap-12 pt-4 sm:pt-6 md:pt-14 lg:grid-cols-2"
        >
          <motion.div variants={fadeUpVariant} className="min-w-0">

            <h1 className="max-w-2xl text-3xl sm:text-4xl md:text-6xl font-black tracking-tight text-gray-900 leading-tight">
              Stories of <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#16A34A] to-green-500">
                Hope &amp; Change.
              </span>
            </h1>

            <p className="mt-5 sm:mt-6 max-w-xl text-base md:text-lg leading-relaxed text-gray-600 font-medium">
              Discover the people, moments, and community initiatives behind
              Nishkam Samarpan Foundation. Every photograph captures a step
              towards a more compassionate world.
            </p>

            <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4">
              <a
                href="#stories"
                className="w-full sm:w-auto min-h-[48px] px-8 py-3.5 bg-[#16A34A] hover:bg-[#15803d] text-white font-bold rounded-xl shadow-[0_4px_12px_rgba(22,163,74,0.25)] transition-all flex items-center justify-center gap-2 group"
              >
                Explore Stories
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </a>

              <Link
                href="/donate"
                className="w-full sm:w-auto min-h-[48px] px-8 py-3.5 bg-white/80 backdrop-blur-sm text-gray-800 hover:text-[#16A34A] border border-gray-200 hover:border-green-300 hover:bg-green-50/50 font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <Heart className="h-4 w-4" /> Support Our Mission
              </Link>
            </div>
          </motion.div>

          <motion.div
            variants={fadeUpVariant}
            className="relative mx-auto w-full max-w-xl min-w-0"
          >
            <div className="grid grid-cols-5 grid-rows-2 gap-2 sm:gap-3">
              <div className="relative col-span-3 row-span-2 min-h-[240px] sm:min-h-[290px] overflow-hidden rounded-2xl sm:rounded-3xl bg-green-100 shadow-[0_20px_50px_rgba(0,0,0,0.08)] border-4 border-white/80">
                <Image
                  src={getCover(posts[0] ?? {}) ?? "/logo.png"}
                  alt={posts[0]?.title ?? "Foundation community work"}
                  fill
                  priority
                  sizes="(max-width: 768px) 80vw, 40vw"
                  className="object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 sm:p-5 pt-12 sm:pt-16 text-white">
                  <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest">
                    Our journey
                  </span>
                  <p className="mt-1 text-sm sm:text-lg font-black leading-snug">
                    Together, we make a difference
                  </p>
                </div>
              </div>

              <div className="relative col-span-2 min-h-[135px] sm:min-h-[165px] overflow-hidden rounded-2xl sm:rounded-3xl bg-orange-100 border-4 border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.05)]">
                <Image
                  src={getCover(posts[1] ?? {}) ?? "/logo.png"}
                  alt={posts[1]?.title ?? "Community initiatives"}
                  fill
                  sizes="(max-width: 768px) 40vw, 20vw"
                  className="object-cover"
                />
              </div>

              <div className="col-span-2 flex min-h-[105px] sm:min-h-[130px] flex-col justify-center rounded-2xl sm:rounded-3xl bg-white/80 backdrop-blur-xl p-3 sm:p-5 border border-gray-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                <div className="mb-2 sm:mb-3 flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-orange-100/80 border border-orange-200 text-orange-500">
                  <Heart className="h-4 w-4 sm:h-5 sm:w-5 fill-orange-500" />
                </div>
                <p className="text-xs sm:text-sm font-black text-gray-900">Service with purpose</p>
                <p className="mt-1 text-[11px] sm:text-xs leading-4 sm:leading-5 text-gray-500 font-medium">
                  Small acts. Lasting impact.
                </p>
              </div>
            </div>

            <div className="absolute -right-1 -top-4 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-4 border-white bg-[#16A34A] text-white shadow-lg sm:-right-5">
              <Leaf className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
          </motion.div>
        </motion.section>

        {/* Gallery content */}
        <section id="stories" className="scroll-mt-24">
          <div className="mb-8 sm:mb-12 text-center">
            <p className="mb-3 text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] text-orange-500">
              Moments that matter
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-gray-900 tracking-tight">
              Our Gallery
            </h2>
            <p className="mt-4 max-w-2xl mx-auto text-gray-600 font-medium leading-relaxed">
              Real stories and glimpses of our work, shared by our team.
            </p>
          </div>

          {loading ? (
            <div className="flex min-h-64 items-center justify-center text-[#16A34A]">
              <LoaderCircle className="mr-3 h-6 w-6 animate-spin" />
              <span className="font-bold">Loading community stories...</span>
            </div>
          ) : error ? (
            <div className="rounded-2xl sm:rounded-3xl border border-orange-200 bg-white/80 backdrop-blur-xl p-6 sm:p-8 text-center shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100/80 border border-orange-200 text-orange-500">
                <Camera className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-black text-gray-900">Gallery unavailable</h3>
              <p className="mt-2 text-sm text-gray-600 font-medium break-words">{error}</p>
              <p className="mt-2 text-xs text-gray-500 font-medium">
                Check that the public gallery API route exists and returns
                published posts.
              </p>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="rounded-2xl sm:rounded-3xl border border-dashed border-green-300 bg-white/70 backdrop-blur-xl px-4 sm:px-6 py-12 sm:py-16 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-100/80 border border-green-200 text-[#16A34A]">
                <Camera className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-black text-gray-900">Stories are on the way</h3>
              <p className="mx-auto mt-3 max-w-md leading-relaxed text-gray-600 font-medium">
                New moments from our community will appear here when the Admin
                publishes gallery stories.
              </p>
            </div>
          ) : (
            /* Featured + other stories: all cards are the same size, side by side */
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={staggerContainer}
              className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3 items-stretch"
            >
              {displayPosts.map((post) => (
                <StoryCard
                  key={post.id}
                  post={post}
                  isFeatured={featuredPost?.id === post.id}
                  isOnlyPost={filteredPosts.length === 1}
                  onOpenMedia={handleOpenMedia}
                  onOpenStory={handleOpenStory}
                />
              ))}
            </motion.div>
          )}
        </section>

        {/* Closing CTA */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={fadeUpVariant}
          className="relative bg-gradient-to-br from-[#16A34A] to-[#15803d] rounded-[1.75rem] sm:rounded-[2.5rem] p-6 sm:p-10 md:p-16 text-center overflow-hidden shadow-[0_20px_40px_rgba(22,163,74,0.2)]"
        >
          {/* Decorative CTA Background Elements */}
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-white opacity-10 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-black opacity-10 rounded-full blur-3xl"></div>

          <div className="relative z-10 max-w-2xl mx-auto">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 border border-white/20">
              <Heart className="h-7 w-7 text-orange-300" />
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-black text-white tracking-tight mb-5 sm:mb-6">
              Be Part of the Story
            </h2>
            <p className="text-green-50 text-base md:text-lg font-medium mb-6 sm:mb-8">
              Follow our journey on Instagram and see the daily work, smiles
              and moments behind every story.
            </p>

            {/* Instagram follow card */}
            <div className="mx-auto max-w-xl rounded-2xl sm:rounded-3xl border border-white/25 bg-white/10 p-4 sm:p-5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_30px_rgba(0,0,0,0.12)] backdrop-blur-md">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white shadow-lg">
                    <InstagramIcon className="h-7 w-7" />
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-green-100/90">
                      Follow our journey
                    </p>
                    <p className="truncate text-lg font-black text-white sm:text-xl">
                      {INSTAGRAM_HANDLE}
                    </p>
                  </div>
                </div>

                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow Nishkam Samarpan Foundation on Instagram (opens in a new tab)"
                  className="group/ig inline-flex min-h-[48px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-black text-[#16A34A] shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#15803d]"
                >
                  Follow Us
                  <ArrowRight className="h-4 w-4 transition-transform group-hover/ig:translate-x-1" />
                </a>
              </div>
            </div>

            {/* What people will see on Instagram */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {["Daily updates", "Behind the scenes", "Community stories"].map(
                (item) => (
                  <span
                    key={item}
                    className="rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-green-50"
                  >
                    {item}
                  </span>
                )
              )}
            </div>
          </div>
        </motion.section>

      </div>

      {/* ====================================================== */}
      {/* STEP 3 — STORY DETAILS MODAL */}
      {/* ====================================================== */}

      <AnimatePresence>
        {selectedStory && (
          <StoryDialog
            key={selectedStory.id}
            story={selectedStory}
            onClose={handleCloseStory}
          />
        )}
      </AnimatePresence>

      {/* Media preview */}
      <AnimatePresence>
        {activeMedia && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveMedia(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Gallery media preview"
          >
            <button
              onClick={() => setActiveMedia(null)}
              className="absolute right-3 top-3 sm:right-5 sm:top-5 z-10 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 transition-colors"
              aria-label="Close media preview"
            >
              <X className="h-6 w-6" />
            </button>

            <div
              onClick={(event) => event.stopPropagation()}
              className="relative max-h-[85vh] w-full max-w-5xl overflow-hidden rounded-2xl sm:rounded-3xl border-4 border-white/20"
            >
              {activeMedia.type === "VIDEO" ? (
                <video
                  src={activeMedia.url}
                  controls
                  autoPlay
                  className="max-h-[85vh] w-full bg-black"
                />
              ) : (
                <div className="relative h-[60vh] sm:h-[70vh] w-full">
                  <Image
                    src={activeMedia.url}
                    alt={activeMedia.caption || "Gallery photograph"}
                    fill
                    sizes="90vw"
                    className="object-contain"
                  />
                </div>
              )}

              {activeMedia.caption && (
                <div className="bg-white px-4 sm:px-5 py-3 text-sm font-bold text-gray-800 break-words">
                  {activeMedia.caption}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}