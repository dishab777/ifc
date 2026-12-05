"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Slide = { url: string; alt_text: string | null };

export function CollectionSlideshow({ images }: { images: Slide[] }) {
  const root = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const availableImages = useMemo(() => images.filter(image => !failedUrls.includes(image.url)), [failedUrls, images]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setMotionAllowed(!preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (paused || !visible || !motionAllowed || availableImages.length < 2) return;
    const interval = window.setInterval(() => {
      setPreviousIndex(index);
      setIndex((index + 1) % availableImages.length);
    }, 3600);
    return () => window.clearInterval(interval);
  }, [availableImages.length, index, motionAllowed, paused, visible]);

  useEffect(() => {
    if (previousIndex === null) return;
    const timeout = window.setTimeout(() => setPreviousIndex(null), 1100);
    return () => window.clearTimeout(timeout);
  }, [previousIndex]);

  useEffect(() => {
    if (!availableImages.length) {
      setIndex(0);
      return;
    }
    setIndex(current => current % availableImages.length);
  }, [availableImages.length]);

  const current = availableImages[index];
  const next = availableImages[(index + 1) % (availableImages.length || 1)];
  const previous = previousIndex === null ? null : availableImages[previousIndex];
  if (!current) return null;

  return (
    <span ref={root} className="collection-slideshow" aria-hidden="true" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <img key={current.url} className="collection-slide is-active" src={current.url} alt="" loading="lazy" decoding="async" onError={() => { setPreviousIndex(null); setFailedUrls(urls => [...urls, current.url]); }} />
      {previous && previous.url !== current.url && <img key={previous.url} className="collection-slide is-previous" src={previous.url} alt="" loading="lazy" decoding="async" onError={() => setFailedUrls(urls => [...urls, previous.url])} />}
      {availableImages.length > 1 && <img key={next.url} className="collection-slide is-next" src={next.url} alt="" loading="lazy" decoding="async" onError={() => setFailedUrls(urls => [...urls, next.url])} />}
    </span>
  );
}
