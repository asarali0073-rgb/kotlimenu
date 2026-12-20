'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Menu, X } from 'lucide-react';
import Wordmark from './Wordmark';
import './hero.css';

const chapters = [
  { label: 'Kotli, online', title: <>Every table in Kotli,<br /> one tap away.</>, description: 'Discover local restaurants and cafes, and explore their latest menus.' },
  { label: 'Discover menus', title: <>Fresh menus,<br /> always live.</>, description: 'Browse menus shared by local owners and find your next meal.' },
  { label: 'Explore Kotli', title: <>Find your next<br /> favourite spot.</>, description: 'Explore restaurants and cafes across Kotli in one place.' },
];
const links = [
  ['/restaurants', 'Restaurants'],
  ['/cafes', 'Cafes'],
  ['/how-it-works', 'How it works'],
];

export default function StoryHero() {
  const story = useRef(null);
  const video = useRef(null);
  const progress = useRef(null);
  const [chapter, setChapter] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    const section = story.current;
    const media = video.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let target = 0;
    let current = 0;
    let disposed = false;

    function measure() {
      const rect = section.getBoundingClientRect();
      const distance = Math.max(1, section.offsetHeight - window.innerHeight);
      target = motion.matches ? 0 : Math.max(0, Math.min(1, -rect.top / distance));
      if (rect.top > 0) current = 0;
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function tick() {
      frame = 0;
      if (disposed) return;
      current += (target - current) * 0.16;
      if (Math.abs(target - current) < 0.0005) current = target;
      if (progress.current) progress.current.style.transform = `scaleX(${current})`;
      setChapter(current < 0.33 ? 0 : current < 0.7 ? 1 : 2);
      if (!motion.matches && media.readyState >= 2 && Number.isFinite(media.duration) && !media.seeking) {
        const time = current * Math.max(0, media.duration - 0.08);
        if (Math.abs(media.currentTime - time) > 0.025) media.currentTime = time;
      }
      if (current !== target) frame = requestAnimationFrame(tick);
    }
    function onSeeked() {
      if (!frame && !disposed) frame = requestAnimationFrame(tick);
    }
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    motion.addEventListener('change', measure);
    media.addEventListener('loadeddata', measure);
    media.addEventListener('seeked', onSeeked);
    measure();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      motion.removeEventListener('change', measure);
      media.removeEventListener('loadeddata', measure);
      media.removeEventListener('seeked', onSeeked);
    };
  }, []);

  return (
    <section className="food-story" ref={story} aria-label="Discover KotliMenu">
      <div className="food-stage">
        <div className="food-scene" aria-hidden="true">
          <video ref={video} src="/hero/burger-scroll.mp4" poster="/hero/burger-poster.jpg"
            muted playsInline preload="auto" onLoadedData={() => setVideoReady(true)} />
        </div>
        <div className="food-shade" aria-hidden="true" />
        <header className="food-header">
          <Link href="/" aria-label="KotliMenu home"><Wordmark /></Link>
          <nav className="food-nav" aria-label="Main navigation">
            {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
          </nav>
          <Link href="/explore" className="food-nav-cta">Browse menus <ArrowRight size={16} /></Link>
          <button className="food-menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          {menuOpen && <nav className="food-mobile-nav" aria-label="Mobile navigation">
            {[...links, ['/explore', 'Browse menus']].map(([href, label]) =>
              <Link key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</Link>)}
          </nav>}
        </header>
        <div className="food-copy" key={chapter}>
          <p className="food-eyebrow"><span /> {chapters[chapter].label}</p>
          {chapter === 0 ? <h1>{chapters[chapter].title}</h1> : <h2>{chapters[chapter].title}</h2>}
          <p className="food-description">{chapters[chapter].description}</p>
          <Link href="/explore" className="food-primary">Browse menus <ArrowRight size={19} /></Link>
        </div>
        <div className="food-progress" aria-hidden="true">
          <span>0{chapter + 1} / 03</span>
          <div className="food-track"><i ref={progress} /></div>
          <span>{videoReady ? 'Scroll to explore' : 'Explore Kotli'}</span>
        </div>
      </div>
    </section>
  );
}
