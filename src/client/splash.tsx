import { requestExpandedMode } from '@devvit/web/client';
import { Play } from 'lucide-react';
import type { MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import './snakebird-splash.css';
import zygotoLogoMarkup from '../../public/zygoto.svg?raw';

const zygotoLogoPath = zygotoLogoMarkup.match(/<path\b[^>]*\bd="([^"]+)"/)![1];

const openGame = (event: MouseEvent<HTMLAnchorElement>) => {
  if (!('devvit' in globalThis)) return;

  event.preventDefault();
  requestExpandedMode(event.nativeEvent, 'game');
};

export const Splash = () => (
  <main className="snakebird-splash">
    <picture>
      <source media="(max-width: 600px)" srcSet="/art/zygoto-mobile-hero.webp" type="image/webp" />
      <img
        className="snakebird-hero"
        src="/art/reddit-daily-hero.webp"
        alt="A sperm swimming toward a smiling ovum"
        width={1400}
        height={1017}
        decoding="async"
        fetchPriority="high"
      />
    </picture>
    <div className="snakebird-splash-scrim" aria-hidden="true" />
    <header className="snakebird-splash-header">
      <div className="zygoto-logo-title">
        <svg
          className="zygoto-logo"
          viewBox="0 0 446.22 164.999"
          role="img"
          aria-label="Zygoto"
        >
          <path d={zygotoLogoPath} fill="#fff8ef" />
        </svg>
      </div>
      <a className="snakebird-play" href="/game.html" onClick={openGame}>
        Play <Play className="snakebird-play-icon" aria-hidden="true" strokeWidth={2.4} />
      </a>
    </header>
  </main>
);

createRoot(document.getElementById('root')!).render(<Splash />);
