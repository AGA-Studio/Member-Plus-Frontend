"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type SyntheticEvent } from "react";
import { cx } from "@/lib/cx";
import { mascotClips, mascotStill, type MascotClip } from "@/lib/mascot";

type MascotPlayerProps = {
  clip: MascotClip;
  onCycle?: () => void;
  paused?: boolean;
  className?: string;
};

type MascotFrame = {
  src: string;
  clip: MascotClip | null;
  playId: number;
};

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const clipRequests = new Map<string, Promise<Blob>>();

function subscribeToReducedMotion(onChange: () => void): () => void {
  const mediaQuery = window.matchMedia(reducedMotionQuery);
  mediaQuery.addEventListener("change", onChange);

  return () => mediaQuery.removeEventListener("change", onChange);
}

function prefersReducedMotion(): boolean {
  return window.matchMedia(reducedMotionQuery).matches;
}

function prefersReducedMotionOnServer(): boolean {
  return true;
}

export function useReducedMotionPreference(): boolean {
  return useSyncExternalStore(subscribeToReducedMotion, prefersReducedMotion, prefersReducedMotionOnServer);
}

function fetchClip(src: string): Promise<Blob> {
  const cached = clipRequests.get(src);

  if (cached) {
    return cached;
  }

  const request = fetch(src).then((response) => {
    if (!response.ok) {
      throw new Error(`Mascot clip failed with status ${response.status}`);
    }

    return response.blob();
  });

  clipRequests.set(src, request);
  void request.catch(() => {
    if (clipRequests.get(src) === request) {
      clipRequests.delete(src);
    }
  });

  return request;
}

export function MascotPlayer({ clip, onCycle, paused = false, className }: MascotPlayerProps) {
  const reducedMotion = useReducedMotionPreference();
  const [frame, setFrame] = useState<MascotFrame>({ src: mascotStill, clip: null, playId: 0 });
  const onCycleRef = useRef(onCycle);
  const playIdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const desiredSrcRef = useRef(mascotStill);
  const displayedUrlRef = useRef<string | null>(null);
  const objectUrlsRef = useRef(new Set<string>());
  const animationEnabledRef = useRef(false);
  const animationEnabled = !paused && !reducedMotion;

  useLayoutEffect(() => {
    onCycleRef.current = onCycle;
  }, [onCycle]);

  useLayoutEffect(() => {
    animationEnabledRef.current = animationEnabled;
  }, [animationEnabled]);

  useEffect(() => {
    const objectUrls = objectUrlsRef.current;

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      for (const url of objectUrls) {
        URL.revokeObjectURL(url);
      }

      objectUrls.clear();
    };
  }, []);

  useEffect(() => {
    const objectUrls = objectUrlsRef.current;
    playIdRef.current += 1;
    const playId = playIdRef.current;
    let cancelled = false;
    let candidateUrl: string | null = null;
    let failed = false;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!animationEnabled) {
      desiredSrcRef.current = mascotStill;
      setFrame({ src: mascotStill, clip: null, playId });

      return () => {
        cancelled = true;
      };
    }

    const clipMetadata = mascotClips[clip];

    const failClip = () => {
      if (failed || cancelled || playId !== playIdRef.current || !animationEnabledRef.current) {
        return;
      }

      failed = true;
      if (candidateUrl) {
        URL.revokeObjectURL(candidateUrl);
        objectUrls.delete(candidateUrl);
        candidateUrl = null;
      }
      desiredSrcRef.current = mascotStill;
      setFrame({ src: mascotStill, clip: null, playId });
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        if (animationEnabledRef.current && playId === playIdRef.current) {
          onCycleRef.current?.();
        }
      }, clipMetadata.duration);
    };

    void fetchClip(clipMetadata.src)
      .then((blob) => {
        if (cancelled || playId !== playIdRef.current) {
          return;
        }

        candidateUrl = URL.createObjectURL(blob);
        objectUrls.add(candidateUrl);
        const preloader = new window.Image();

        preloader.onload = () => {
          if (!candidateUrl) {
            return;
          }

          if (cancelled || playId !== playIdRef.current) {
            URL.revokeObjectURL(candidateUrl);
            objectUrls.delete(candidateUrl);
            candidateUrl = null;
            return;
          }

          desiredSrcRef.current = candidateUrl;
          setFrame({ src: candidateUrl, clip, playId });
        };

        preloader.onerror = () => {
          failClip();
        };

        preloader.src = candidateUrl;
      })
      .catch(failClip);

    return () => {
      cancelled = true;
      if (candidateUrl && candidateUrl !== displayedUrlRef.current) {
        URL.revokeObjectURL(candidateUrl);
        objectUrls.delete(candidateUrl);
        candidateUrl = null;
      }
    };
  }, [animationEnabled, clip]);

  function handleLoad(event: SyntheticEvent<HTMLImageElement>): void {
    const loadedSrc = event.currentTarget.getAttribute("src") ?? event.currentTarget.currentSrc;

    if (loadedSrc !== desiredSrcRef.current) {
      if (loadedSrc.startsWith("blob:")) {
        URL.revokeObjectURL(loadedSrc);
        objectUrlsRef.current.delete(loadedSrc);
      }

      return;
    }

    const previousUrl = displayedUrlRef.current;
    displayedUrlRef.current = loadedSrc.startsWith("blob:") ? loadedSrc : null;

    if (previousUrl && previousUrl !== loadedSrc) {
      URL.revokeObjectURL(previousUrl);
      objectUrlsRef.current.delete(previousUrl);
    }

    if (frame.clip && timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!animationEnabledRef.current || !frame.clip || frame.playId !== playIdRef.current) {
      return;
    }

    const { duration, loops } = mascotClips[frame.clip];
    const completedPlayId = frame.playId;

    const completeCycle = () => {
      if (!animationEnabledRef.current || completedPlayId !== playIdRef.current) {
        return;
      }

      onCycleRef.current?.();

      if (loops && completedPlayId === playIdRef.current) {
        timerRef.current = setTimeout(completeCycle, duration);
      }
    };

    timerRef.current = setTimeout(completeCycle, duration);
  }

  return (
    <Image
      unoptimized
      src={frame.src}
      alt=""
      aria-hidden
      width={276}
      height={216}
      className={cx("h-auto", className)}
      onLoad={handleLoad}
    />
  );
}
