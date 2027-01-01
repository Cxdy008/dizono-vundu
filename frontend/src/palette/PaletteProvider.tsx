import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../api/client";
import type { PostSummary, Project } from "../api/types";
import { readToken } from "../hooks/motion";
import { useLang } from "../i18n/language";
import { CommandPalette } from "./CommandPalette";
import { PaletteContext } from "./paletteContext";

export type PaletteContent =
  | { status: "idle" | "loading" }
  | { status: "ok"; projects: Project[]; posts: PostSummary[] }
  | { status: "error" };

const isApple = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

/**
 * Owns the palette: the ⌘K / Ctrl+K shortcut, open state, focus return, and the
 * projects and posts it searches, fetched on first open and kept for the visit.
 * Closing fades out over --duration-close before the dialog unmounts (instant under
 * reduced motion, where the token is 0).
 */
export function PaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const lang = useLang();
  const [content, setContent] = useState<PaletteContent>({ status: "idle" });
  const returnFocus = useRef<HTMLElement | null>(null);
  const isOpenRef = useRef(false);
  // Mirrors `content` so `open` can decide whether to fetch without re-creating itself.
  const status = useRef<PaletteContent["status"]>("idle");

  const loadContent = useCallback(() => {
    if (status.current === "loading") return;
    status.current = "loading";
    setContent({ status: "loading" });
    Promise.all([api.projects(lang), api.latestPosts(50, lang)]).then(
      ([projects, posts]) => { status.current = "ok"; setContent({ status: "ok", projects, posts }); },
      () => { status.current = "error"; setContent({ status: "error" }); },
    );
  }, [lang]);

  const open = useCallback((from?: HTMLElement) => {
    window.clearTimeout(closeTimer.current);
    setClosing(false);
    if (!isOpenRef.current) returnFocus.current = from ?? (document.activeElement as HTMLElement | null);
    isOpenRef.current = true;
    setOpen(true);
    if (status.current === "idle" || status.current === "error") loadContent();
  }, [loadContent]);

  const close = useCallback(() => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    setOpen(false);
    returnFocus.current?.focus();
    const fade = readToken("--duration-close");
    if (fade > 0) {
      setClosing(true);
      // Normally the fade's animationend unmounts it (finishClosing); this is a fallback
      // in case the animation never runs (e.g. a background tab).
      closeTimer.current = window.setTimeout(() => setClosing(false), fade + 200);
    }
  }, []);

  const finishClosing = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    setClosing(false);
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (isOpen) close();
        else open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, open, close]);

  const controls = useMemo(
    () => ({ isOpen, open, close, shortcutLabel: isApple ? "⌘K" : "Ctrl K" }),
    [isOpen, open, close],
  );

  return (
    <PaletteContext.Provider value={controls}>
      {children}
      {(isOpen || closing) && <CommandPalette content={content} onRetry={loadContent} onClose={close} closing={!isOpen} onClosed={finishClosing} />}
    </PaletteContext.Provider>
  );
}
