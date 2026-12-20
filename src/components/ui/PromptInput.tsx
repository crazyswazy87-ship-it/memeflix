
"use client";

import * as React from "react";
import {
  useRef,
  useState,
  useEffect,
  useCallback,
} from "react";

import "../../styles/PromptInput.css";
import { useCreatePost } from "@/lib/react-query/queriesAndMutations";
import { useUserContext } from "@/constants/context/AuthContext";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

// -----------------------------------------------------------------------------
// Transitions
// -----------------------------------------------------------------------------

const SPRING_TRANSITION =
  "max-width 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)";

const SMOOTH_HEIGHT_TRANSITION =
  "max-width 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), height 0.15s ease-out";

const DRAFT_KEY = "memeflix_post_draft";

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

interface Attachment {
  id: string;
  file: File;
  url: string;
  name: string;
  width?: number;
  height?: number;
}

interface PostDraft {
  caption?: string;
  aura?: string;
  visibility?: string;
}

type PostType = "text" | "image" | "video";

export interface PromptInputProps {
  mode?: "create" | "edit";
  postId?: string;
  originalPostId?: string;
  initialImageUrl?: string;
  initialImageId?: string;
  initialVideoId?: string;
  initialPostType?: PostType;
  initialVisibility?: string;

onSubmit?: (
  value: string,
  meta: {
    aura: string;
    attachments: File[];
    visibility: string;
    postType: PostType;
    hashtag?: string;
    sensitive?: boolean;
  }
) => void;

  placeholder?: string;
  className?: string;
  models?: string[];
  efforts?: string[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  maxAttachments?: number;
  defaultAura?: string;
}

// -----------------------------------------------------------------------------
// Draft helpers
// -----------------------------------------------------------------------------

function readDraft(): PostDraft {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as PostDraft) : {};
  } catch {
    return {};
  }
}

// -----------------------------------------------------------------------------
// Icons
// -----------------------------------------------------------------------------

function ArrowUpIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 12V2M7 2L2.5 6.5M7 2L11.5 6.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HashtagIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 3L8 21M16 3L14 21M4 9H21M3 15H20"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 2.5V11.5M2.5 7H11.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DynamicBarsIcon({ level }: { level: string }) {
  const isMediumOrHigh =
    level === "Everyone" || level === "Followers";

  const isHigh = level === "Everyone";

  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="8"
        width="2.5"
        height="4.5"
        rx="1"
        fill="currentColor"
      />
      <rect
        x="5.75"
        y="5"
        width="2.5"
        height="7.5"
        rx="1"
        fill="currentColor"
        opacity={isMediumOrHigh ? 1 : 0.3}
      />
      <rect
        x="10"
        y="2"
        width="2.5"
        height="10.5"
        rx="1"
        fill="currentColor"
        opacity={isHigh ? 1 : 0.3}
      />
    </svg>
  );
}

// -----------------------------------------------------------------------------
// Morphing Text
// -----------------------------------------------------------------------------

function MorphingText({ text }: { text: string }) {
  const [width, setWidth] = useState<number | "auto">("auto");
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (spanRef.current) {
      setWidth(spanRef.current.offsetWidth);
    }
  }, [text]);

  return (
    <span
      className="prompt-morphing-text"
      style={{ width }}
    >
      <span
        ref={spanRef}
        className="prompt-morphing-measure"
      >
        {text}
      </span>

      <span
        key={text}
        className="prompt-morphing-visible"
      >
        {text}
      </span>
    </span>
  );
}

// -----------------------------------------------------------------------------
// Attachment Thumbnail
// -----------------------------------------------------------------------------

function AttachmentThumb({
  attachment,
  index,
  onRemove,
  onOpen,
  registerRef,
}: {
  attachment: Attachment;
  index: number;
  onRemove: (id: string) => void;
  onOpen: (attachment: Attachment, rect: DOMRect) => void;
  registerRef: (
    id: string,
    el: HTMLButtonElement | null
  ) => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  return (
    <button
      ref={(el) => {
        btnRef.current = el;
        registerRef(attachment.id, el);
      }}
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={(e) => {
        e.stopPropagation();

        if (btnRef.current) {
          onOpen(
            attachment,
            btnRef.current.getBoundingClientRect()
          );
        }
      }}
      style={{
        animationDelay: `${index * 35}ms`,
        animationFillMode: "backwards",
      }}
      className="prompt-attachment-thumb"
      aria-label={`Open preview of ${attachment.name}`}
    >
{attachment.file.type.startsWith("video/") ? (
  <video
    src={attachment.url}
    className="prompt-attachment-image"
    muted
    playsInline
    preload="metadata"
  />
) : (
  <img
    src={attachment.url}
    alt={attachment.name}
    className="prompt-attachment-image"
    draggable={false}
  />
)}

      <span
        className={`prompt-attachment-overlay ${
          isHovered ? "is-hovered" : ""
        }`}
      >
        <span
          role="button"
          tabIndex={-1}
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(attachment.id);
          }}
          className={`prompt-attachment-remove ${
            isHovered ? "is-visible" : ""
          }`}
          aria-label={`Remove ${attachment.name}`}
        >
          <CloseIcon />
        </span>
      </span>
    </button>
  );
}

// -----------------------------------------------------------------------------
// Attachment Gallery Modal
// -----------------------------------------------------------------------------

function AttachmentGalleryModal({
  attachment,
  originRect,
  onClose,
}: {
  attachment: Attachment;
  originRect: DOMRect;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<
    "opening" | "open" | "closing"
  >("opening");

  const [targetRect, setTargetRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    radius: number;
  } | null>(null);

  useEffect(() => {
    const maxW = Math.min(window.innerWidth * 0.86, 560);
    const maxH = Math.min(window.innerHeight * 0.78, 720);

    const naturalW = attachment.width || 800;
    const naturalH = attachment.height || 600;

    const scale = Math.min(
      maxW / naturalW,
      maxH / naturalH,
      1.6
    );

    const width = naturalW * scale;
    const height = naturalH * scale;

    setTargetRect({
      top: (window.innerHeight - height) / 2,
      left: (window.innerWidth - width) / 2,
      width,
      height,
      radius: 20,
    });

    const raf = requestAnimationFrame(() => {
      setPhase("open");
    });

    return () => cancelAnimationFrame(raf);
  }, [attachment]);

  const handleClose = useCallback(() => {
    setPhase("closing");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };

    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [handleClose]);

  const isOpen = phase === "open";
  const isClosing = phase === "closing";

  const geometry =
    isOpen && targetRect
      ? targetRect
      : {
          top: originRect.top,
          left: originRect.left,
          width: originRect.width,
          height: originRect.height,
          radius: 12,
        };

  const animEasing = isClosing
    ? "ease-out"
    : "cubic-bezier(0.175, 0.885, 0.32, 1.275)";

  const animDur = isClosing ? "0.3s" : "0.45s";

  const flipTransition = `
    top ${animDur} ${animEasing},
    left ${animDur} ${animEasing},
    width ${animDur} ${animEasing},
    height ${animDur} ${animEasing},
    border-radius ${animDur} ${animEasing}
  `;

  return (
    <div
      className="prompt-gallery-modal"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${attachment.name}`}
    >
      <div
        className="prompt-gallery-backdrop"
        style={{ opacity: isOpen ? 1 : 0 }}
      />

      <div
        className="prompt-gallery-image-container"
        style={{
          top: geometry.top,
          left: geometry.left,
          width: geometry.width,
          height: geometry.height,
          borderRadius: geometry.radius,
          transition: flipTransition,
          boxShadow: isOpen
            ? "0 24px 60px -12px rgb(0 0 0 / 0.35)"
            : "0 0 0 0 rgb(0 0 0 / 0)",
        }}
        onTransitionEnd={(e) => {
          if (
            phase === "closing" &&
            e.target === e.currentTarget &&
            e.propertyName === "top"
          ) {
            onClose();
          }
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {attachment.file.type.startsWith("video/") ? (
          <video
            src={attachment.url}
            className="prompt-gallery-image"
            controls
            autoPlay
            playsInline
          />
        ) : (
          <img
            src={attachment.url}
            alt={attachment.name}
            className="prompt-gallery-image"
            draggable={false}
          />
        )}
      </div>

      <button
        type="button"
        onClick={handleClose}
        style={{
          opacity: isOpen ? 1 : 0,
          transform: isOpen ? "scale(1)" : "scale(0.7)",
        }}
        className={`prompt-gallery-close ${
          !isOpen ? "is-disabled" : ""
        }`}
        aria-label="Close attachment preview"
      >
        <span className="prompt-gallery-close-icon">
          <CloseIcon />
        </span>
      </button>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Aura Categories
// -----------------------------------------------------------------------------

const auraCategories: Record<string, string[]> = {
  "🌍 Kenyan Culture": [
    "Kanairo Aura",
    "Sheng Aura",
    "Nganya Aura",
    "Campus Aura",
    "Mjengo Aura",
    "Street Aura",
    "Hustler Aura",
  ],

  "📈 Aura Status": [
    "Aura Lost",
    "Aura Farming",
    "-1000 Aura",
    "+1000 Aura",
    "Rising Aura",
    "Legendary Aura",
    "Infinite Aura",
  ],

  "😈 Personality": [
    "Villian Aura",
    "Delulu Aura",
    "Broke Aura",
    "Savage Aura",
    "Toxic Aura",
    "Lucky Aura",
    "Genius Aura",
    "Overthinker Aura",
    "Batman Aura",
  ],

  "🌐 Social Media": [
    "Viral Aura",
    "Fyp Aura",
    "Comment-sec Aura",
    "DM Aura",
    "Screenshot Aura",
  ],

  "🌌 Vibes": ["Midnight Aura"],
};

// -----------------------------------------------------------------------------
// Main Component
// -----------------------------------------------------------------------------

export const PromptInput = React.forwardRef<
  HTMLDivElement,
  PromptInputProps
>(
(
  {
    originalPostId,
    initialImageUrl,
    initialImageId,
    initialVideoId,
    initialPostType = "text",
    initialVisibility = "Everyone",
    onSubmit,
    placeholder = "What's on your mind?",
    className = "",
    models: _models,
    efforts = ["Only Me", "Everyone", "Followers"],
    defaultValue = "",
    value: controlledValue,
    onChange,
    maxAttachments = 1,
    defaultAura = "",
  },
  ref
) => {
    const navigate = useNavigate();
    const { user } = useUserContext();

    const {
      mutateAsync: createPost,
      isPending: isCreatingPost,
    } = useCreatePost();

    // -------------------------------------------------------------------------
    // Initial draft and state
    // -------------------------------------------------------------------------

    const [expanded, setExpanded] = useState(false);
    const [isSmoothResize, setIsSmoothResize] = useState(false);

    const [localValue, setLocalValue] = useState(() => {
      if (originalPostId) return defaultValue;
      const draft = readDraft();
      return defaultValue || draft.caption || "";
    });

    const [selectedAura, setSelectedAura] = useState(() => {
      if (originalPostId) return defaultAura;
      const draft = readDraft();
      return defaultAura || draft.aura || "";
    });

    const [effortIndex, setEffortIndex] = useState(() => {
      if (originalPostId) {
        const index = efforts.indexOf(initialVisibility);
        return index >= 0 ? index : Math.max(0, efforts.indexOf("Everyone"));
      }

      const draft = readDraft();
      const savedVisibility = draft.visibility || "Everyone";
      const index = efforts.indexOf(savedVisibility);

      return index >= 0 ? index : Math.max(0, efforts.indexOf("Everyone"));
    });

    const [isAuraSelectOpen, setIsAuraSelectOpen] =
      useState(false);

    const [attachments, setAttachments] = useState<Attachment[]>([]);

    const [activeAttachment, setActiveAttachment] = useState<{
      attachment: Attachment;
      rect: DOMRect;
    } | null>(null);

    const [hoverStyle, setHoverStyle] = useState({
      opacity: 0,
      transform: "translateY(0px) scale(0.95)",
      transition: "none",
    });

    const [containerHeight, setContainerHeight] = useState(116);
    const [textareaHeight, setTextareaHeight] = useState(68);
    const [isScrolling, setIsScrolling] = useState(false);

    const isControlled = controlledValue !== undefined;

    const value = isControlled
      ? controlledValue
      : localValue;

    const currentVisibility = efforts[effortIndex] || "Everyone";

    const hasAttachments = attachments.length > 0;

    const hasValue =
      value.trim().length > 0 || hasAttachments;

    // -------------------------------------------------------------------------
    // Refs
    // -------------------------------------------------------------------------

    const valueRef = useRef(value);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const internalContainerRef = useRef<HTMLDivElement>(null);

    const topFadeRef = useRef<HTMLDivElement>(null);
    const bottomFadeRef = useRef<HTMLDivElement>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    const thumbRefs = useRef(
      new Map<string, HTMLButtonElement | null>()
    );

    // -------------------------------------------------------------------------
    // Sync props and value
    // -------------------------------------------------------------------------

    useEffect(() => {
      valueRef.current = value;
    }, [value]);

    useEffect(() => {
      if (!defaultAura) return;
      setSelectedAura(defaultAura);
    }, [defaultAura]);

    // -------------------------------------------------------------------------
    // Recoverable local draft
    // -------------------------------------------------------------------------

    useEffect(() => {
      if (isControlled || typeof window === "undefined") return;

      try {
        const draft = {
          caption: value,
          aura: selectedAura,
          visibility: currentVisibility,
          updatedAt: new Date().toISOString(),
        };

        if (
          draft.caption.trim() ||
          draft.aura ||
          draft.visibility !== "Everyone"
        ) {
          window.localStorage.setItem(
            DRAFT_KEY,
            JSON.stringify(draft)
          );
        } else {
          window.localStorage.removeItem(DRAFT_KEY);
        }
      } catch (error) {
        console.warn(
          "[PromptInput] Could not save local draft:",
          error
        );
      }
    }, [
      value,
      selectedAura,
      currentVisibility,
      isControlled,
    ]);

    // -------------------------------------------------------------------------
    // Text value changes
    // -------------------------------------------------------------------------

    const handleValueChange = useCallback(
      (nextValue: string) => {
        setIsSmoothResize(true);

        if (!isControlled) {
          setLocalValue(nextValue);
        }

        valueRef.current = nextValue;
        onChange?.(nextValue);
      },
      [isControlled, onChange]
    );

    const expand = useCallback(() => {
      setIsSmoothResize(false);
      setExpanded(true);
    }, []);

    // -------------------------------------------------------------------------
    // Textarea fades and height
    // -------------------------------------------------------------------------

    const updateFades = useCallback(() => {
      const el = textareaRef.current;
      if (!el) return;

      const {
        scrollTop,
        scrollHeight,
        clientHeight,
      } = el;

      if (topFadeRef.current) {
        topFadeRef.current.style.opacity = String(
          Math.min(scrollTop / 20, 1)
        );
      }

      if (bottomFadeRef.current) {
        const bottomScroll =
          scrollHeight - clientHeight - scrollTop;

        bottomFadeRef.current.style.opacity = String(
          Math.min(Math.max(bottomScroll - 16, 0) / 10, 1)
        );
      }
    }, []);

    useEffect(() => {
      const el = textareaRef.current;
      if (!el) return;

      const previousTransition = el.style.transition;

      el.style.transition = "none";
      el.style.height = "0px";

      const scrollHeight = el.scrollHeight;

      const newHeight = Math.max(
        68,
        Math.min(scrollHeight, 160)
      );

      el.style.height = `${newHeight}px`;
      el.style.transition = previousTransition;

      setTextareaHeight(newHeight);
      setIsScrolling(scrollHeight > 160);

      const timeout = window.setTimeout(updateFades, 0);

      return () => window.clearTimeout(timeout);
    }, [value, expanded, updateFades]);

    useEffect(() => {
      setContainerHeight(Math.max(116, textareaHeight + 48));

      const timeout = window.setTimeout(updateFades, 0);

      return () => window.clearTimeout(timeout);
    }, [textareaHeight, updateFades]);

    // -------------------------------------------------------------------------
    // Close Aura dropdown when clicking outside
    // -------------------------------------------------------------------------

    useEffect(() => {
      if (!isAuraSelectOpen) return;

      const handleOutsideClick = (event: MouseEvent) => {
        if (
          internalContainerRef.current &&
          !internalContainerRef.current.contains(
            event.target as Node
          )
        ) {
          setIsAuraSelectOpen(false);
        }
      };

      document.addEventListener(
        "mousedown",
        handleOutsideClick
      );

      return () => {
        document.removeEventListener(
          "mousedown",
          handleOutsideClick
        );
      };
    }, [isAuraSelectOpen]);

    // -------------------------------------------------------------------------
    // Blur handling
    // -------------------------------------------------------------------------

    const handleBlur = (
      event: React.FocusEvent<HTMLDivElement>
    ) => {
      const nextTarget = event.relatedTarget;

      if (
        nextTarget instanceof Node &&
        internalContainerRef.current?.contains(nextTarget)
      ) {
        return;
      }

      if (!value.trim() && !hasAttachments) {
        setIsSmoothResize(false);
        setExpanded(false);
        setIsAuraSelectOpen(false);
      }
    };

    // -------------------------------------------------------------------------
    // Insert hashtag at the current cursor position
    // -------------------------------------------------------------------------

    const insertHashtag = useCallback(() => {
      const textarea = textareaRef.current;
      const currentValue = valueRef.current;

      if (!textarea) {
        handleValueChange(`${currentValue}#`);
        setExpanded(true);
        return;
      }

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      const prefix =
        start > 0 && !/\s/.test(currentValue[start - 1])
          ? " "
          : "";

      const insertion = `${prefix}#`;

      const nextValue =
        currentValue.slice(0, start) +
        insertion +
        currentValue.slice(end);

      handleValueChange(nextValue);

      setExpanded(true);
      setIsSmoothResize(true);

      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;

        el.focus();

        const cursor = start + insertion.length;
        el.setSelectionRange(cursor, cursor);
      });
    }, [handleValueChange]);

    // -------------------------------------------------------------------------
    // Attachments: file chooser
    // -------------------------------------------------------------------------

    const openFileChooser = (
      event: React.MouseEvent<HTMLButtonElement>
    ) => {
      event.preventDefault();
      event.stopPropagation();

      if (attachments.length >= maxAttachments) {
        toast.error(
          `You can attach a maximum of ${maxAttachments} file(s).`
        );
        return;
      }

      fileInputRef.current?.click();
    };

    const addAttachment = useCallback(
      (
        file: File,
        url: string,
        width: number,
        height: number
      ) => {
        const id = [
          file.name,
          file.lastModified,
          Math.random().toString(36).slice(2, 8),
        ].join("-");

        setAttachments((previous) => {
          if (previous.length >= maxAttachments) {
            URL.revokeObjectURL(url);
            toast.error(
              `You can attach a maximum of ${maxAttachments} file(s).`
            );
            return previous;
          }

          return [
            ...previous,
            {
              id,
              file,
              url,
              name: file.name,
              width,
              height,
            },
          ];
        });
      },
      [maxAttachments]
    );

    const handleFilesChosen = (
      event: React.ChangeEvent<HTMLInputElement>
    ) => {
      const file = event.target.files?.[0];

      // Allow the same file to be selected again later.
      event.target.value = "";

      if (!file) return;

      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");

      if (!isImage && !isVideo) {
        toast.error("Choose an image or video file.");
        return;
      }

      if (attachments.length >= maxAttachments) {
        toast.error(
          `You can attach a maximum of ${maxAttachments} file(s).`
        );
        return;
      }

      if (!expanded) {
        setIsSmoothResize(false);
        setExpanded(true);
      } else {
        setIsSmoothResize(true);
      }

      const url = URL.createObjectURL(file);

      if (isVideo) {
        const video = document.createElement("video");

        video.preload = "metadata";

        video.onloadedmetadata = () => {
          addAttachment(
            file,
            url,
            video.videoWidth || 800,
            video.videoHeight || 600
          );

          video.removeAttribute("src");
          video.load();
        };

        video.onerror = () => {
          addAttachment(file, url, 800, 600);
        };

        video.src = url;
        return;
      }

      const img = new Image();

      img.onload = () => {
        addAttachment(
          file,
          url,
          img.naturalWidth || 800,
          img.naturalHeight || 600
        );
      };

      img.onerror = () => {
        addAttachment(file, url, 800, 600);
      };

      img.src = url;
    };

    const removeAttachment = useCallback((id: string) => {
      setIsSmoothResize(true);

      setAttachments((previous) => {
        const target = previous.find(
          (attachment) => attachment.id === id
        );

        if (target) {
          URL.revokeObjectURL(target.url);
        }

        return previous.filter(
          (attachment) => attachment.id !== id
        );
      });

      thumbRefs.current.delete(id);
    }, []);

    // -------------------------------------------------------------------------
    // Visibility
    // -------------------------------------------------------------------------

    const cycleEffort = (
      event: React.MouseEvent<HTMLButtonElement>
    ) => {
      event.preventDefault();
      event.stopPropagation();

      setEffortIndex((previous) => {
        if (efforts.length === 0) return 0;
        return (previous + 1) % efforts.length;
      });
    };

    // -------------------------------------------------------------------------
    // Select Aura
    // -------------------------------------------------------------------------

    const selectAura = (aura: string) => {
      setSelectedAura(aura);
      setIsAuraSelectOpen(false);
      setIsSmoothResize(true);
    };

    // -------------------------------------------------------------------------
    // Submit post
    // -------------------------------------------------------------------------

    const handleSubmit = async () => {
      const caption = value.trim();

      if (isCreatingPost) return;

      if (!caption && !hasAttachments) {
        toast.error(
          "Write something or attach an image/video first."
        );
        return;
      }

      if (!selectedAura.trim()) {
        toast.error("Choose an Aura before publishing.");
        setExpanded(true);
        setIsAuraSelectOpen(true);
        return;
      }

      const files = attachments.map(
        (attachment) => attachment.file
      );

      const mediaFile = files[0];

      const postType: PostType = mediaFile
      ? mediaFile.type.startsWith("video/")
        ? "video"
        : "image"
      : initialPostType;

      const visibility = currentVisibility;

      const meta = {
        aura: selectedAura,
        visibility,
        postType,
        attachments: files,
      };

      setIsSmoothResize(false);

      // Support custom submission without requiring an Appwrite user.
      if (onSubmit) {
        try {
          onSubmit(caption, meta);
        } catch (error) {
          console.error(
            "[PromptInput] Custom submission failed:",
            error
          );

          toast.error("Your post could not be submitted.");
        }

        return;
      }

      const profileId = user?.profileId;

      if (!profileId) {
        toast.error(
          "Your user profile could not be found. Please sign in again."
        );
        return;
      }

      try {
        const newPost = await createPost({
          caption,
          ...(files.length > 0 ? { file: files } : {}),
          ...(!files.length && initialPostType === "image"
            ? {
                imageUrl: initialImageUrl,
                imageId: initialImageId,
              }
            : {}),
          ...(!files.length && initialPostType === "video"
            ? { videoId: initialVideoId }
            : {}),
          aura: selectedAura,
          visibility,
          userId: profileId,
          postType,
          ...(originalPostId ? { originalPostId } : {}),
        });

        if (!newPost) {
          toast.error(
            "Your post could not be published. Please try again."
          );
          return;
        }

        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch (error) {
          console.warn(
            "[PromptInput] Could not clear saved draft:",
            error
          );
        }

        attachments.forEach((attachment) => {
          URL.revokeObjectURL(attachment.url);
        });

        setAttachments([]);
        handleValueChange("");
        setSelectedAura("");
        setEffortIndex(
          Math.max(0, efforts.indexOf("Everyone"))
        );
        setExpanded(false);
        setIsAuraSelectOpen(false);

        toast.success("Post published successfully.");

        navigate("/home");
      } catch (error) {
        console.error(
          "[PromptInput] Create post failed:",
          error
        );

        toast.error(
          "Your post could not be published. Please try again."
        );
      }
    };

    // -------------------------------------------------------------------------
    // Action button: hashtag when empty, publish when populated
    // -------------------------------------------------------------------------

    const showArrow = hasValue;

    const onActionButtonClick = (
      event: React.MouseEvent<HTMLButtonElement>
    ) => {
      event.preventDefault();
      event.stopPropagation();

      if (isCreatingPost) return;

      if (hasValue) {
        void handleSubmit();
      } else {
        insertHashtag();
      }
    };

    // -------------------------------------------------------------------------
    // Render
    // -------------------------------------------------------------------------

    return (
      <>
        <div
          ref={(node) => {
            if (typeof ref === "function") {
              ref(node);
            } else if (ref) {
              ref.current = node;
            }

            internalContainerRef.current = node;
          }}
          onBlur={handleBlur}
          className={`prompt-wrapper ${className}`}
          style={{
            maxWidth: expanded ? 480 : 320,
            transition: isSmoothResize
              ? "max-width 0.15s ease-out"
              : "max-width 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
          }}
        >
          {/* Hidden file input */}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFilesChosen}
            className="prompt-hidden-input"
            tabIndex={-1}
            aria-hidden="true"
          />

          {/* Attachments */}

          <div
            aria-hidden={!hasAttachments}
            className="prompt-attachment-tab"
            style={{
              height: hasAttachments && expanded ? 68 : 0,
              transition: isSmoothResize
                ? "height 0.15s ease-out"
                : "height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
            }}
          >
            <div
              className="prompt-attachment-list"
              style={{
                transform:
                  hasAttachments && expanded
                    ? "translateY(0)"
                    : "translateY(100%)",
                opacity:
                  hasAttachments && expanded ? 1 : 0,
                transition: isSmoothResize
                  ? "transform 0.15s ease-out, opacity 0.15s ease-out"
                  : "transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.3s ease-out",
              }}
            >
              {attachments.map((attachment, index) => (
                <AttachmentThumb
                  key={attachment.id}
                  attachment={attachment}
                  index={index}
                  onRemove={removeAttachment}
                  onOpen={(item, rect) => {
                    setActiveAttachment({
                      attachment: item,
                      rect,
                    });
                  }}
                  registerRef={(id, el) => {
                    thumbRefs.current.set(id, el);
                  }}
                />
              ))}
            </div>
          </div>

          {/* Main input */}

          <div
            onMouseDown={(event) => {
              const isTextarea =
                event.target === textareaRef.current;

              if (expanded && !isTextarea) {
                event.preventDefault();
                textareaRef.current?.focus();
              }
            }}
            style={{
              height: expanded ? containerHeight : 48,
              transition: isSmoothResize
                ? SMOOTH_HEIGHT_TRANSITION
                : SPRING_TRANSITION,
              overflow: expanded ? "visible" : "hidden",
            }}
            className={`prompt-card ${
              expanded ? "prompt-card-expanded" : ""
            }`}
          >
            {/* Textarea */}

            <textarea
              ref={textareaRef}
              value={value}
              onChange={(event) => {
                handleValueChange(event.target.value);
              }}
              onFocus={() => {
                if (!expanded) setExpanded(true);
              }}
              onScroll={updateFades}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey
                ) {
                  event.preventDefault();

                  if (!isCreatingPost) {
                    void handleSubmit();
                  }
                }

                if (
                  event.key === "Escape" &&
                  !value.trim() &&
                  !hasAttachments
                ) {
                  setIsSmoothResize(false);
                  setExpanded(false);
                  setIsAuraSelectOpen(false);
                }
              }}
              placeholder={placeholder}
              aria-label="Post caption"
              style={{
                transition: isSmoothResize
                  ? "height 0.15s ease-out"
                  : "opacity 0.3s ease-out, transform 0.3s ease-out, height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
              }}
              className={`prompt-textarea ${
                expanded
                  ? "prompt-textarea-expanded"
                  : ""
              } ${
                isScrolling
                  ? "prompt-textarea-scroll"
                  : ""
              }`}
            />

            {/* Scroll fades */}

            <div
              ref={topFadeRef}
              className="prompt-top-fade"
            />

            <div
              ref={bottomFadeRef}
              className="prompt-bottom-fade"
              style={{
                opacity: 0,
                top: `${textareaHeight - 32}px`,
                transition: isSmoothResize
                  ? "top 0.15s ease-out"
                  : "top 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
              }}
            />

            {/* Collapsed placeholder */}

            <button
              type="button"
              onClick={expand}
              style={{
                transition: isSmoothResize
                  ? "none"
                  : "all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
              }}
              className={`prompt-placeholder ${
                !expanded
                  ? "prompt-placeholder-visible"
                  : ""
              }`}
              aria-label="Open post composer"
            >
              {placeholder}
            </button>

            {/* Bottom actions */}

            <div
              className={`prompt-bottom-actions ${
                expanded ? "prompt-actions-visible" : ""
              }`}
            >
              {/* Aura selector */}

              <div className="prompt-model-wrapper">
                <button
                  type="button"
                  disabled={Boolean(originalPostId)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={(event) => {
                    event.stopPropagation();

                    setIsAuraSelectOpen((previous) => !previous);
                  }}
                  className={`prompt-model-button ${
                    isAuraSelectOpen
                      ? "prompt-model-button-open"
                      : ""
                  }`}
                  aria-label={
                    selectedAura
                      ? `Selected Aura: ${selectedAura}`
                      : "Choose a required Aura"
                  }
                  aria-expanded={isAuraSelectOpen}
                  aria-haspopup="listbox"
                >
                  <span className="prompt-control-text">
                    <MorphingText
                      text={selectedAura || "Choose Aura *"}
                    />
                  </span>
                </button>

                {/* Aura dropdown */}

                <div
                  style={{ transformOrigin: "bottom left" }}
                  onMouseLeave={() => {
                    setHoverStyle((previous) => ({
                      ...previous,
                      opacity: 0,
                      transform: previous.transform.replace(
                        "scale(1)",
                        "scale(0.95)"
                      ),
                      transition:
                        "opacity 0.2s ease-in, transform 0.2s ease-out",
                    }));
                  }}
                  className={`prompt-model-menu ${
                    isAuraSelectOpen
                      ? "prompt-model-menu-open"
                      : ""
                  }`}
                  role="listbox"
                  aria-label="Choose Aura"
                >
                <div
                  className="prompt-model-menu-inner"
                  style={{
                    maxHeight: "220px",
                    overflowY: "auto",
                    overflowX: "hidden",
                    overscrollBehavior: "contain",
                    scrollbarWidth: "thin",
                    WebkitOverflowScrolling: "touch",
                  }}
                >
                    <div
                      style={hoverStyle}
                      className="prompt-model-hover"
                    />

                    {Object.entries(auraCategories).map(
                      ([category, auras]) => (
                        <React.Fragment key={category}>
                          <div
                            className="prompt-model-category"
                            style={{
                              padding: "8px 12px 5px",
                              fontSize: "10px",
                              opacity: 0.55,
                              letterSpacing: "0.08em",
                              textTransform: "uppercase",
                            }}
                          >
                            {category}
                          </div>

                          {auras.map((aura, index) => (
                            <button
                              key={aura}
                              type="button"
                              role="option"
                              aria-selected={selectedAura === aura}
                              onMouseDown={(event) => {
                                event.preventDefault();
                              }}
                              onMouseEnter={() => {
                                setHoverStyle((previous) => ({
                                  opacity: 1,
                                  transform: `translateY(${
                                    index * 34
                                  }px) scale(1)`,
                                  transition:
                                    previous.opacity === 0
                                      ? "opacity 0.15s ease-out"
                                      : "transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.15s ease",
                                }));
                              }}
                              onClick={(event) => {
                                event.stopPropagation();
                                selectAura(aura);
                              }}
                              className="prompt-model-option"
                            >
                              <span className="prompt-model-option-content">
                                {aura}
                              </span>
                            </button>
                          ))}
                        </React.Fragment>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Post visibility */}

              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onClick={cycleEffort}
                className="prompt-effort-button"
                aria-label={`Post visibility: ${currentVisibility}`}
              >
                <DynamicBarsIcon level={currentVisibility} />

                <span className="prompt-control-text">
                  <MorphingText text={currentVisibility} />
                </span>
              </button>

              {/* Add attachment */}

              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onClick={openFileChooser}
                disabled={attachments.length >= maxAttachments}
                className="prompt-add-button"
                aria-label="Attach image or video"
              >
                <PlusIcon />
              </button>
            </div>

            {/* Action button: hashtag or publish */}

            <button
              type="button"
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={onActionButtonClick}
              disabled={isCreatingPost}
              aria-label={
                isCreatingPost
                  ? "Publishing post"
                  : showArrow
                    ? "Publish post"
                    : "Insert hashtag"
              }
              className={`prompt-action-button ${
                isCreatingPost
                  ? "prompt-action-button-loading"
                  : ""
              }`}
            >
              {isCreatingPost ? (
                <span
                  className="prompt-publish-spinner"
                  aria-hidden="true"
                />
              ) : (
                <span className="prompt-action-icons">
                  <span className="prompt-action-icon prompt-action-icon-visible">
                    {showArrow ? (
                      <ArrowUpIcon />
                    ) : (
                      <HashtagIcon />
                    )}
                  </span>
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Attachment preview gallery */}

        {activeAttachment && (
          <AttachmentGalleryModal
            attachment={activeAttachment.attachment}
            originRect={activeAttachment.rect}
            onClose={() => setActiveAttachment(null)}
          />
        )}
      </>
    );
  }
);

