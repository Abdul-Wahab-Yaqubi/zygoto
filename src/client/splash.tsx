import './index.css';
import { requestExpandedMode } from '@devvit/web/client';
import { createRoot } from 'react-dom/client';

export const Splash = () => {
  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  return (
    <main className="splash-shell">
      <div className="splash-topbar">
        <span className="wordmark">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          zygotformer<span className="wordmark-dot">.</span>
        </span>
        <span className="build-tag">A LITTLE PLAYTEST</span>
      </div>
      <div className="splash-content">
        <div className="splash-copy">
          <p className="eyebrow">SMALL LIFE. BIG POSSIBILITIES.</p>
          <h1>
            From little things,
            <br />
            <em>big adventures.</em>
          </h1>
          <p>
            Meet your tiny life-form. Hop between platforms, gather five seeds,
            and help a little world grow.
          </p>
          {isLocal ? (
            <a className="primary-button" href="./game.html">
              Let’s grow <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <button
              className="primary-button"
              onClick={(event) =>
                void requestExpandedMode(event.nativeEvent, 'game')
              }
            >
              Let’s grow <span aria-hidden="true">↗</span>
            </button>
          )}
          <span className="splash-caption">
            ONE TINY LEVEL · PLAY AT YOUR OWN PACE
          </span>
        </div>
        <div className="splash-garden" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="preview-ring" />
          <div className="preview-platform platform-one" />
          <div className="preview-platform platform-two" />
          <div className="preview-platform platform-three" />
          <span className="preview-seed seed-one" />
          <span className="preview-seed seed-two" />
          <span className="preview-seed seed-three" />
          <div className="preview-creature">
            <span className="sprout" />
            <i />
            <i />
            <span className="feet" />
          </div>
          <span className="specimen-label">
            SPECIMEN 001
            <br />
            <strong>ready to grow.</strong>
          </span>
        </div>
      </div>
      <footer className="splash-footer">
        <span className="status-dot" />
        PHASER POWERED<span className="footer-separator">/</span>KEYBOARD +
        TOUCH
      </footer>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<Splash />);
