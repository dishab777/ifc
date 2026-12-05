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

  function fitImage(image: HTMLImageElement) {
    const aspect = image.naturalWidth / Math.max(image.naturalHeight, 1);
    image.classList.toggle("is-contained", aspect < .72 || aspect > 1.65);
  }

  function SlideFrame({ slide, variant }: { slide: Slide; variant: "active" | "previous" | "next" }) {
    return (
      <span key={`${variant}-${slide.url}`} className={`collection-slide-frame is-${variant}`}>
        <img className="collection-slide-bg" src={slide.url} alt="" loading="lazy" decoding="async" onLoad={event => fitImage(event.currentTarget)} onError={() => setFailedUrls(urls => [...urls, slide.url])} />
        <span className="collection-slide-tint" />
        <img className="collection-slide-fg" src={slide.url} alt="" loading="lazy" decoding="async" onLoad={event => fitImage(event.currentTarget)} onError={() => setFailedUrls(urls => [...urls, slide.url])} />
      </span>
    );
  }

  return (
    <span ref={root} className="collection-slideshow" aria-hidden="true" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {previous && previous.url !== current.url && <SlideFrame slide={previous} variant="previous" />}
      {availableImages.length > 1 && <SlideFrame slide={next} variant="next" />}
      <SlideFrame slide={current} variant="active" />
    </span>
  );
}
