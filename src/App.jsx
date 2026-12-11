import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Info } from 'lucide-react';
import Cubes from './Cubes';
import GalleryCanvas from './GalleryCanvas';
import PokemonModal, { prefetchPokemonDetails } from './PokemonModal';
import PokeballCursor from './PokeballCursor';
import CreditsModal from '@/components/CreditsModal';
import './CreditsModal.css';
import SearchHighlightBar from './SearchHighlightBar';
import { isSoundMuted, playTileTapSfx, setSoundMuted } from './soundEffects';
import { ATLAS_COLS, ATLAS_ROWS, buildPokemonAtlas } from './pokemonAtlas';

const ZOOM_STEPS = [1, 1.5, 2.2, 3.2];
const BG_MODES = [
  { id: 'hex', label: 'Hex' },
  { id: 'lines', label: 'Lines' },
  { id: 'cubes', label: 'Cubes' }
];

function App() {
  const [loaderPhase, setLoaderPhase] = useState('spinning'); // 'spinning' | 'docking' | 'done'
  const [atlas, setAtlas] = useState({
    canvas: null,
    cols: ATLAS_COLS,
    rows: ATLAS_ROWS,
    items: [],
    ready: false,
    version: 0
  });
  const [selectedTile, setSelectedTile] = useState(null);
  const [modalClosing, setModalClosing] = useState(false);
  const [cardHovering, setCardHovering] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [activeType, setActiveType] = useState('all');
  const [highlightedId, setHighlightedId] = useState(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [zoomIdx, setZoomIdx] = useState(0);
  const [bgMode, setBgMode] = useState('hex');
  const [theme, setTheme] = useState('dark');
  const [muted, setMuted] = useState(isSoundMuted);
  const [uiHidden, setUiHidden] = useState(false);
  const pointerRef = useRef({ x: 0, y: 0, inside: false });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    buildPokemonAtlas({
      signal: controller.signal,
      onComplete: result => {
        if (result) {
          setAtlas(prev => ({
            canvas: result.canvas,
            cols: result.cols,
            rows: result.rows,
            items: result.items,
            ready: true,
            version: prev.version + 1
          }));
          setLoaderPhase('docking');
        }
      },
      onUpdate: result => {
        if (result) {
          setAtlas(prev => ({
            ...prev,
            canvas: result.canvas,
            items: result.items,
            version: prev.version + 1
          }));
        }
      }
    }).catch(error => {
      if (error.name !== 'AbortError') console.error(error);
    });
    return () => controller.abort();
  }, []);

  const getDockTarget = useCallback(() => pointerRef.current, []);
  const handleDockComplete = useCallback(() => setLoaderPhase('done'), []);

  const handleTileClick = useCallback(tile => {
    playTileTapSfx();
    prefetchPokemonDetails(tile.item);
    setModalClosing(false);
    setCardFlipped(false);
    setCardHovering(false);
    setSelectedTile(tile);
  }, []);

  const handleSelectSearchPokemon = useCallback(item => {
    if (!item) return;
    playTileTapSfx();
    prefetchPokemonDetails(item);
    setHighlightedId(item.id);
    setFocusNonce(n => n + 1);
  }, []);

  const handleToggleSound = useCallback(() => {
    setMuted(setSoundMuted(!muted));
  }, [muted]);

  const handleToggleTheme = useCallback(
    event => {
      playTileTapSfx();
      const nextTheme = theme === 'dark' ? 'light' : 'dark';
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduce || typeof document.startViewTransition !== 'function') {
        setTheme(nextTheme);
        return;
      }
      const targetEl = event?.currentTarget || document.querySelector('.theme-trigger');
      const rect = targetEl?.getBoundingClientRect?.();
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const x = rect && rect.width > 0 ? rect.left + rect.width * 0.5 : vw * 0.5;
      const y = rect && rect.height > 0 ? rect.top + rect.height * 0.5 : vh * 0.5;
      const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
      const xPct = ((x / vw) * 100).toFixed(3);
      const yPct = ((y / vh) * 100).toFixed(3);
      const rPct = ((endRadius / (Math.hypot(vw, vh) / Math.SQRT2)) * 100 + 2).toFixed(2);
      document.documentElement.classList.add('theme-transitioning');
      const transition = document.startViewTransition(() => {
        flushSync(() => {
          document.documentElement.setAttribute('data-theme', nextTheme);
          setTheme(nextTheme);
        });
      });
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [`circle(0% at ${xPct}% ${yPct}%)`, `circle(${rPct}% at ${xPct}% ${yPct}%)`]
            },
            {
              duration: 580,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)'
            }
          );
        })
        .catch(() => {});
      transition.finished
        .finally(() => {
          document.documentElement.classList.remove('theme-transitioning');
        })
        .catch(() => {});
    },
    [theme]
  );

  const handleZoomIn = useCallback(() => {
    playTileTapSfx();
    setZoomIdx(idx => Math.min(ZOOM_STEPS.length - 1, idx + 1));
  }, []);

  const handleZoomOut = useCallback(() => {
    playTileTapSfx();
    setZoomIdx(idx => Math.max(0, idx - 1));
  }, []);

  const zoom = ZOOM_STEPS[zoomIdx];

  const handleClosingStart = useCallback(() => {
    setModalClosing(true);
    setCardHovering(false);
  }, []);

  const handleClose = useCallback(() => {
    setSelectedTile(null);
    setModalClosing(false);
    setCardFlipped(false);
    setCardHovering(false);
  }, []);

  const handleToggleUiHidden = useCallback(() => {
    playTileTapSfx();
    setUiHidden(prev => !prev);
  }, []);

  const anyModalOpen = Boolean(selectedTile) || creditsOpen;
  const anyBlurActive = (Boolean(selectedTile) && !modalClosing) || creditsOpen;
  const pokeballOpen = Boolean(selectedTile) && !modalClosing && cardHovering && !cardFlipped;
  const hudVisible = loaderPhase === 'done' && !selectedTile && !creditsOpen;

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      {bgMode === 'cubes' && (
        <Cubes
          gap={0.16}
          faceColor={theme === 'light' ? '#ffffff' : '#1b1626'}
          edgeColor={theme === 'light' ? 'rgba(173, 69, 99, 0.22)' : 'rgba(214, 146, 168, 0.28)'}
          edgeWidth={1.15}
          edgeStyle="solid"
          faceOpacity={1}
          shading={theme === 'light' ? 0.34 : 0.72}
          maxAngle={42}
          radius={3.2}
          speed={1}
          bounce={0.42}
          brush={1}
          perspective={0.32}
          autoAnimate={true}
          rippleOnClick={true}
          rippleColor={theme === 'light' ? '#ad4563' : '#c65c7b'}
          rippleSpeed={1}
          intro={true}
          atlasCanvas={atlas.canvas}
          atlasCols={atlas.cols}
          atlasRows={atlas.rows}
          atlasReady={atlas.ready}
          atlasVersion={atlas.version}
          revealActive={loaderPhase === 'done'}
          pointerOutRef={pointerRef}
          pokemonItems={atlas.items}
          onTileClick={handleTileClick}
          onTilePrefetch={prefetchPokemonDetails}
          activeType={activeType}
          highlightedId={highlightedId}
          focusNonce={focusNonce}
          zoom={zoom}
          lightMode={theme === 'light'}
          modalOpen={anyModalOpen}
          blurActive={anyBlurActive}
        />
      )}

      {(bgMode === 'lines' || bgMode === 'hex') && (
        <GalleryCanvas
          variant={bgMode}
          atlasCanvas={atlas.canvas}
          atlasCols={atlas.cols}
          atlasRows={atlas.rows}
          atlasReady={atlas.ready}
          atlasVersion={atlas.version}
          revealActive={loaderPhase === 'done'}
          pointerOutRef={pointerRef}
          pokemonItems={atlas.items}
          onTileClick={handleTileClick}
          onTilePrefetch={prefetchPokemonDetails}
          activeType={activeType}
          highlightedId={highlightedId}
          focusNonce={focusNonce}
          zoom={zoom}
          lightMode={theme === 'light'}
          modalOpen={anyModalOpen}
          blurActive={anyBlurActive}
        />
      )}

      <SearchHighlightBar
        visible={hudVisible}
        uiHidden={uiHidden}
        onToggleUiHidden={handleToggleUiHidden}
        pokemonItems={atlas.items}
        activeType={activeType}
        onTypeChange={setActiveType}
        onSelectPokemon={handleSelectSearchPokemon}
        onClearHighlight={() => setHighlightedId(null)}
        bgModes={BG_MODES}
        bgMode={bgMode}
        onBgModeChange={nextMode => {
          if (bgMode === nextMode) return;
          playTileTapSfx();
          setBgMode(nextMode);
        }}
      />

      <PokemonModal
        selection={selectedTile}
        lightMode={theme === 'light'}
        onClosingStart={handleClosingStart}
        onClose={handleClose}
        onCardHoverChange={setCardHovering}
        onCardFlipChange={setCardFlipped}
        loaderPhase={loaderPhase}
        getDockTarget={getDockTarget}
        onDockComplete={handleDockComplete}
      />

      <div
        className={`bottom-left-dock${hudVisible ? ' bottom-left-dock--visible' : ''}${uiHidden ? ' bottom-left-dock--ui-hidden' : ''}`}
      >
        <div
          className={`zoom-dock${uiHidden ? ' zoom-dock--hidden' : ''}`}
          role="group"
          aria-label="Zoom controls"
          aria-hidden={uiHidden}
        >
          <button
            type="button"
            className="zoom-dock-btn"
            onClick={handleZoomOut}
            disabled={zoomIdx === 0}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
          <span className="zoom-dock-sep" aria-hidden="true" />
          <span className="zoom-dock-readout" aria-live="polite">
            {zoom.toFixed(1)}×
          </span>
          <span className="zoom-dock-sep" aria-hidden="true" />
          <button
            type="button"
            className="zoom-dock-btn"
            onClick={handleZoomIn}
            disabled={zoomIdx === ZOOM_STEPS.length - 1}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>

        <a
          href="https://aistudio-by-rd.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="social-x-btn"
          aria-label="Visit RD Showcase"
          title="Visit RD Showcase"
          onClick={() => playTileTapSfx()}
        >
          <img
            src={theme === 'light' ? '/Light_logo.png' : '/Dark_logo.png'}
            alt="RD Showcase"
            className="social-x-avatar"
            draggable={false}
          />
        </a>
      </div>

      <div className={`bottom-actions${hudVisible && !uiHidden ? ' bottom-actions--visible' : ''}`}>
        <button
          type="button"
          className="theme-trigger"
          onClick={handleToggleTheme}
          aria-pressed={theme === 'light'}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? (
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          )}
          <span className="theme-label">{theme === 'light' ? 'Dark' : 'Light'}</span>
        </button>

        <span className="bottom-actions-sep" aria-hidden="true" />

        <button
          type="button"
          className="sound-trigger"
          onClick={handleToggleSound}
          aria-pressed={!muted}
          aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
        >
          {muted ? (
            <svg
              width="11.5"
              height="11.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg
              width="11.5"
              height="11.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            </svg>
          )}
          <span className="sound-label">{muted ? 'Muted' : 'Sound'}</span>
        </button>

        <span className="bottom-actions-sep" aria-hidden="true" />

        <button
          type="button"
          className="credits-trigger"
          aria-label="Open Credits & Info"
          onClick={() => setCreditsOpen(true)}
        >
          <Info size={11} strokeWidth={2.2} aria-hidden="true" />
          <span>Credits</span>
        </button>
      </div>

      <CreditsModal open={creditsOpen} onClose={() => setCreditsOpen(false)} />

      <PokeballCursor
        visible={loaderPhase === 'done'}
        isOpen={pokeballOpen}
        pointerRef={pointerRef}
      />
    </div>
  );
}

export default App;
