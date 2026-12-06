import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

// Photographs from life at Udukku. All served from local /assets/images/events/.
const PHOTOS = [
  {
    src: '/assets/images/events/community-listening-circle.webp',
    alt: 'Musicians performing live on tabla, harmonium and sitar at an Udukku music session.',
    caption: 'Shared moments',
  },
  {
    src: '/assets/images/events/gathering-in-the-round.webp',
    alt: 'A woman helping a young girl sing into a microphone at an Udukku music event.',
    caption: 'In harmony',
  },
  {
    src: '/assets/images/events/before-the-first-note.webp',
    alt: 'Udukku "The Music in You" logo board on an easel.',
    caption: 'Stories we carry',
  },
  {
    src: '/assets/images/events/student-masterclass.webp',
    alt: 'A man playing a flute while seated on a cushion, with Indian string instruments behind him',
    caption: 'A glimpse of joy',
  },
  {
    src: '/assets/images/events/cultural-evening.webp',
    alt: 'A group of people posing with the Udukku logo board at an evening music event.',
    caption: 'Memories in motion',
  },
  {
    src: '/assets/images/events/indian-classical-evening.webp',
    alt: 'A man playing the harmonium beside a man playing the flute, with a sitar in the foreground.',
    caption: 'Together in rhythm',
  },
  {
    src: '/assets/images/events/workshop-in-session.webp',
    alt: 'Smiling audience gathered at an Udukku community music event.',
    caption: 'Quiet between the notes',
  },
  {
    src: '/assets/images/events/the-closing-bow.webp',
    alt: 'A woman speaking into a microphone at an Udukku open mic, in front of an Udukku banner.',
    caption: 'Moments that matter',
  },
  {
    src: '/assets/images/events/between-the-ragas.webp',
    alt: 'A guitarist plays as a woman and a young girl sing into microphones at an Udukku event.',
    caption: 'Captured memories',
  },
];

export const Gallery = () => {
  const [active, setActive] = useState(null); // index or null

  const close = useCallback(() => setActive(null), []);
  const prev = useCallback(
    () => setActive((i) => (i === null ? i : (i - 1 + PHOTOS.length) % PHOTOS.length)),
    []
  );
  const next = useCallback(
    () => setActive((i) => (i === null ? i : (i + 1) % PHOTOS.length)),
    []
  );

  useEffect(() => {
    if (active === null) return;
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [active, close, prev, next]);

  return (
    <section data-testid="gallery-section" className="bg-cream">
      <div className="udukku-section py-16 md:py-20">
        <div className="max-w-3xl mb-10 md:mb-12">
          <span className="reveal uppercase tracking-[0.28em] text-xs text-brown-mid">
            Life at Udukku
          </span>
          <h2 className="reveal text-display mt-4 text-4xl sm:text-5xl lg:text-[56px] text-brown-dark" style={{ transitionDelay: '80ms' }}>
            They came, they experienced, they left {' '}
            <span className="text-italic-serif text-orange">with memories</span>.
          </h2>
          <p className="reveal mt-4 text-brown-mid text-base md:text-lg max-w-xl leading-relaxed" style={{ transitionDelay: '160ms' }}>
            <Link to="/services/music-workshops-events" className="font-medium text-orange underline underline-offset-4 transition-colors hover:text-orange-dark">
              Open jams
            </Link>
            ,{' '}
            <Link to="/services/music-workshops-events" className="font-medium text-orange underline underline-offset-4 transition-colors hover:text-orange-dark">
              poetry recitals
            </Link>
            ,{' '}
            <Link to="/services/music-meditation" className="font-medium text-orange underline underline-offset-4 transition-colors hover:text-orange-dark">
              music meditation workshops
            </Link>
            ,{' '}
            <Link to="/services/music-meditation" className="font-medium text-orange underline underline-offset-4 transition-colors hover:text-orange-dark">
              Sound to Strokes sessions
            </Link>
            , and a few new friendships along the way.
          
          </p>
        </div>

        {/* Responsive dense grid — no awkward gaps at any breakpoint */}
        <div
          data-testid="gallery-grid"
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5 grid-flow-dense"
        >
          {PHOTOS.map((p, i) => {
            const isFeature = i === 0;
            return (
              <button
                key={p.src}
                type="button"
                data-testid={`gallery-tile-${i}`}
                onClick={() => setActive(i)}
                className={`group relative block w-full overflow-hidden rounded-2xl bg-brown-light/20 focus:outline-none focus:ring-2 focus:ring-orange/60 aspect-square ${
                  isFeature ? 'col-span-2 md:row-span-2' : ''
                }`}
              >
                <img
                  src={p.src}
                  alt={p.alt}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05] sepia-soft"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <div className="pointer-events-none absolute left-4 right-4 bottom-4 translate-y-2 opacity-0 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-500 text-left">
                  <span className="text-white text-sm tracking-wide">
                    {p.caption}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lightbox */}
      {active !== null && (
        <div
          data-testid="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={PHOTOS[active].alt}
          className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          onClick={close}
        >
          <button
            data-testid="lightbox-close"
            onClick={close}
            aria-label="Close"
            className="absolute top-5 right-5 w-11 h-11 inline-flex items-center justify-center rounded-full bg-white/10 text-white border border-white/30 hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            data-testid="lightbox-prev"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            aria-label="Previous photo"
            className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-full bg-white/10 text-white border border-white/30 hover:bg-white/20"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            data-testid="lightbox-next"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            aria-label="Next photo"
            className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-full bg-white/10 text-white border border-white/30 hover:bg-white/20"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <figure
            className="relative max-w-5xl w-full max-h-[80vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={PHOTOS[active].src}
              alt={PHOTOS[active].alt}
              className="max-h-[78vh] w-auto rounded-xl shadow-2xl object-contain"
            />
            <figcaption className="mt-4 text-white/80 text-sm tracking-wide">
              {PHOTOS[active].caption}
              <span className="mx-2 text-white/40">·</span>
              <span className="text-white/50">
                {active + 1} / {PHOTOS.length}
              </span>
            </figcaption>
          </figure>
        </div>
      )}
    </section>
  );
};

export default Gallery;
