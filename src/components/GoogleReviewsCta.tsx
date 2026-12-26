import { useState } from 'react';

/** Official Google review page for Dipali Telecom. Opened on Google's own site - nothing is submitted or stored here. */
export const GOOGLE_REVIEW_URL = 'https://g.page/r/CafNM50UnX6yECE/review';

const STARS = [1, 2, 3, 4, 5] as const;
const STAR_PATH = 'M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96L12 2.5z';

function GoogleG({ className = '' }: { className?: string }) {
  // Official four-colour Google "G" mark, drawn inline (no external request, so the strict CSP is untouched).
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function GoogleReviewsCta() {
  const [hovered, setHovered] = useState(0);

  return (
    <section aria-labelledby="google-reviews-heading" className="bg-ivory border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        <div className="bg-white border border-line rounded-2xl px-5 py-6 sm:px-8 grid gap-5 lg:grid-cols-[1.1fr_1fr] lg:gap-10 items-center">
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] text-brand-hover mb-2">YOUR FEEDBACK MATTERS</p>
            <h2 id="google-reviews-heading" className="font-display text-2xl sm:text-3xl font-extrabold text-graphite tracking-tight mb-2">
              How was your experience?
            </h2>
            <p className="text-[#52525B] text-base leading-relaxed max-w-md mb-3">
              Help us improve by sharing your experience with Dipali Telecom.
            </p>
            <div className="inline-flex items-center gap-2 border border-line rounded-full pl-2.5 pr-3.5 py-1.5 bg-ivory">
              <GoogleG className="w-4 h-4" />
              <span className="text-sm font-medium text-[#3C4043]">Google Reviews</span>
            </div>
          </div>

          <div className="flex flex-col items-start lg:items-center text-left lg:text-center">
            <div
              role="group"
              aria-label="Rate Dipali Telecom on Google"
              className="flex -ml-1.5 lg:ml-0"
              onMouseLeave={() => setHovered(0)}
            >
              {STARS.map((n) => (
                <a
                  key={n}
                  href={GOOGLE_REVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${n} ${n === 1 ? 'star' : 'stars'} out of 5 - opens Google Reviews in a new tab`}
                  onMouseEnter={() => setHovered(n)}
                  onFocus={(e) => {
                    // keyboard focus only - a mouse click must not leave stars stuck highlighted
                    if (e.currentTarget.matches(':focus-visible')) setHovered(n);
                  }}
                  onBlur={() => setHovered(0)}
                  className="group flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                >
                  <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9 transition-transform duration-150 group-hover:scale-110" aria-hidden="true" focusable="false">
                    <path
                      d={STAR_PATH}
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                      stroke="#C27C0E"
                      fill={n <= hovered ? '#F5B301' : 'transparent'}
                      className="transition-colors duration-150"
                    />
                  </svg>
                </a>
              ))}
            </div>
            <p className="text-sm text-[#52525B] mt-0.5 mb-3">Tap a star to rate your experience.</p>
            <a
              href={GOOGLE_REVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-graphite text-white font-semibold text-sm px-6 min-h-11 rounded-lg hover:bg-brand-hover transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
            >
              <GoogleG className="w-4 h-4 bg-white rounded-full p-px" />
              Write a Google Review
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <p className="text-xs text-muted mt-2">Your review will be submitted securely on Google.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
