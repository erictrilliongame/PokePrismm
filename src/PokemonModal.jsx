import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import PokemonRainbowCard, {
  CARD_COLLECTIONS,
  downloadPokemonRainbowCardPng,
  fetchPokemonCardData,
  getCachedRainbowCardCanvas,
  getCollectionMeta,
  prefetchPokemonRainbowCard
} from './PokemonRainbowCard';
import {
  playCardFlipWhoosh,
  playRareSparkleChime
} from './soundEffects';
import ThreeCardFlight from './ThreeCardFlight';
import { shouldDismissModalOnBackdropClick } from '@/lib/modalDismissGuard';
import './PokemonModal.css';

const detailsCache = new Map();
const inflightCache = new Map();
const artworkImgCache = new Map();

const COLLECTION_MINIMAL_LABELS = {
  'sir-ex': { label: 'SIR ex', code: 'SVP' },
  'ir-art': { label: 'Illustration', code: 'SVI' },
  'hyper-gold': { label: 'Hyper Gold', code: 'OBF' },
  'tera-ex': { label: 'Tera Crystal', code: 'PRE' },
  'base-1999': { label: 'Base 1999', code: 'BS' },
  'vmax-alt': { label: 'VMAX Alt', code: 'EVS' },
  'gx-rainbow': { label: 'GX Rainbow', code: 'UNM' },
  'gold-star': { label: 'Gold Star', code: 'EX' }
};

const MODERN_COLLECTION_IDS = new Set(['sir-ex', 'ir-art', 'hyper-gold', 'tera-ex']);

const STAT_META = {
  hp: { label: 'HP', bar: 'linear-gradient(90deg, #4ade80, #22c55e)' },
  attack: { label: 'ATK', bar: 'linear-gradient(90deg, #fb7185, #f97316)' },
  defense: { label: 'DEF', bar: 'linear-gradient(90deg, #fbbf24, #f59e0b)' },
  'special-attack': { label: 'SP.ATK', bar: 'linear-gradient(90deg, #38bdf8, #6366f1)' },
  'special-defense': { label: 'SP.DEF', bar: 'linear-gradient(90deg, #a78bfa, #8b5cf6)' },
  speed: { label: 'SPD', bar: 'linear-gradient(90deg, #f472b6, #ec4899)' }
};

const TYPE_TINTS = {
  fire: 'rgba(255, 107, 74, 0.24)',
  water: 'rgba(74, 163, 255, 0.24)',
  grass: 'rgba(86, 204, 114, 0.24)',
  electric: 'rgba(255, 212, 71, 0.24)',
  psychic: 'rgba(255, 105, 180, 0.24)',
  ice: 'rgba(116, 224, 240, 0.24)',
  dragon: 'rgba(130, 108, 255, 0.26)',
  dark: 'rgba(120, 105, 145, 0.28)',
  fairy: 'rgba(255, 150, 210, 0.24)',
  fighting: 'rgba(230, 92, 70, 0.24)',
  poison: 'rgba(176, 98, 235, 0.24)',
  ground: 'rgba(218, 175, 98, 0.24)',
  rock: 'rgba(190, 166, 110, 0.24)',
  bug: 'rgba(154, 206, 68, 0.24)',
  ghost: 'rgba(132, 108, 204, 0.26)',
  steel: 'rgba(175, 192, 212, 0.24)',
  flying: 'rgba(145, 180, 255, 0.24)'
};

const cleanFlavor = text => (text ? text.replace(/[\n\f\r]+/g, ' ').replace(/\s+/g, ' ').trim() : '');

const formatLabel = str =>
  String(str || '')
    .split('-')
    .map(part => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');

export const fetchPokemonDetails = async (id, signal) => {
  if (detailsCache.has(id)) return detailsCache.get(id);
  if (inflightCache.has(id)) return inflightCache.get(id);

  const task = (async () => {
    const [pokeRes, speciesRes] = await Promise.all([
      fetch(`https://pokeapi.co/api/v2/pokemon/${id}`, { signal }),
      fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`, { signal }).catch(() => null)
    ]);
    if (!pokeRes.ok) throw new Error(`PokeAPI error: ${pokeRes.status}`);
    const poke = await pokeRes.json();
    const species = speciesRes && speciesRes.ok ? await speciesRes.json() : null;

    const flavorEntry = species?.flavor_text_entries?.find(e => e.language?.name === 'en');
    const genusEntry = species?.genera?.find(g => g.language?.name === 'en');

    const stats = (poke.stats || []).map(s => {
      const meta = STAT_META[s.stat.name] || {
        label: s.stat.name.toUpperCase(),
        bar: 'linear-gradient(90deg, #ff5f56, #ffb347)'
      };
      return {
        key: s.stat.name,
        label: meta.label,
        bar: meta.bar,
        value: s.base_stat
      };
    });
    const hpStat = stats.find(s => s.key === 'hp')?.value ?? '—';
    const bst = stats.reduce((sum, s) => sum + s.value, 0);

    const details = {
      id: poke.id,
      types: (poke.types || []).map(t => t.type.name),
      heightM: (poke.height / 10).toFixed(1),
      weightKg: (poke.weight / 10).toFixed(1),
      baseExp: poke.base_experience ?? '—',
      abilities: (poke.abilities || []).map(a => formatLabel(a.ability.name)),
      stats,
      hp: hpStat,
      bst,
      description: cleanFlavor(flavorEntry?.flavor_text),
      genus: genusEntry?.genus || ''
    };
    detailsCache.set(id, details);
    return details;
  })();

  inflightCache.set(id, task);
  try {
    return await task;
  } finally {
    inflightCache.delete(id);
  }
};

export const prefetchPokemonDetails = item => {
  if (!item) return;
  if (!detailsCache.has(item.id) && !inflightCache.has(item.id)) {
    fetchPokemonDetails(item.id).catch(() => {});
  }
  prefetchPokemonRainbowCard(item.id, 'sir-ex', item.formattedName);
  if (item.artworkUrl && !artworkImgCache.has(item.artworkUrl)) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0) artworkImgCache.set(item.artworkUrl, img);
    };
    img.src = item.artworkUrl;
  }
};

const getCardDimensions = () => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(350, Math.round(vw * 0.88), Math.round(vh * 0.74 * 0.715));
  const height = Math.round(width / 0.715);
  return { width, height, vw, vh };
};

const PokemonModal = ({
  selection,
  lightMode = false,
  onClose,
  onClosingStart,
  onCardHoverChange,
  onCardFlipChange,
  loaderPhase,
  getDockTarget,
  onDockComplete
}) => {
  const [phase, setPhase] = useState('idle'); // 'idle' | 'opening' | 'ready' | 'closing'
  const [flight, setFlight] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [collectionId, setCollectionId] = useState(CARD_COLLECTIONS[0].id);
  const [activePokemonId, setActivePokemonId] = useState(null);
  const [cardData, setCardData] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [details, setDetails] = useState(null);
  const [downloadState, setDownloadState] = useState('idle');
  const [imgSrc, setImgSrc] = useState('');
  const [dims, setDims] = useState(getCardDimensions);
  const stageRef = useRef(null);
  const flightSeqRef = useRef(0);
  const savedTimerRef = useRef(0);
  const menuCloseTimerRef = useRef(0);
  const menuHoverOpenedRef = useRef(false);
  const openedAtRef = useRef(0);
  const backdropPointerDownRef = useRef(false);

  const closeMenuNow = useCallback(() => {
    window.clearTimeout(menuCloseTimerRef.current);
    menuCloseTimerRef.current = 0;
    menuHoverOpenedRef.current = false;
    setMenuOpen(false);
  }, []);

  const handleMenuPointerEnter = useCallback(
    event => {
      if (event.pointerType === 'touch') return;
      window.clearTimeout(menuCloseTimerRef.current);
      menuCloseTimerRef.current = 0;
      if (!menuOpen) {
        menuHoverOpenedRef.current = true;
      }
      setMenuOpen(true);
    },
    [menuOpen]
  );

  const handleMenuPointerLeave = useCallback(
    event => {
      if (event.pointerType === 'touch') return;
      window.clearTimeout(menuCloseTimerRef.current);
      if (!menuHoverOpenedRef.current) return;
      menuCloseTimerRef.current = window.setTimeout(() => {
        closeMenuNow();
      }, 140);
    },
    [closeMenuNow]
  );

  const measureStageOffsets = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect || stageRect.width <= 0) {
      return { offsetX: 0, offsetY: 34.5 };
    }
    return {
      offsetX: stageRect.left + stageRect.width / 2 - vw / 2,
      offsetY: vh / 2 - (stageRect.top + stageRect.height / 2)
    };
  };

  const startClose = useCallback(() => {
    if (!selection || phase !== 'ready') return;
    closeMenuNow();
    onCardHoverChange?.(false);
    onClosingStart?.();
    setPhase('closing');

    const { offsetX, offsetY } = measureStageOffsets();
    const cachedImg = artworkImgCache.get(selection.item.artworkUrl) || null;
    const resolvedDetails = details || detailsCache.get(selection.item.id) || { id: selection.item.id, types: selection.item.types || [], genus: '' };
    const backTargetId = activePokemonId ?? selection.item.id;

    flightSeqRef.current += 1;
    setFlight({
      id: flightSeqRef.current,
      mode: 'close',
      item: selection.item,
      rect: selection.rect,
      details: resolvedDetails,
      artworkImg: cachedImg || selection.tileCanvas || null,
      cardW: dims.width,
      cardH: dims.height,
      targetCenterOffsetX: offsetX,
      targetCenterOffsetY: offsetY,
      startFlipped: flipped,
      lightMode,
      customBackCanvas: flipped ? getCachedRainbowCardCanvas(backTargetId, collectionId) : null
    });
  }, [selection, phase, details, dims, flipped, lightMode, activePokemonId, collectionId, closeMenuNow, onClosingStart, onCardHoverChange]);

  const handleFlightComplete = useCallback(
    finishedJob => {
      if (finishedJob.id !== flightSeqRef.current) return;
      if (finishedJob.mode === 'open') {
        setPhase('ready');
      } else if (finishedJob.mode === 'close') {
        setFlight(null);
        setPhase('idle');
        onCardFlipChange?.(false);
        onCardHoverChange?.(false);
        onClose();
      }
    },
    [onClose, onCardFlipChange, onCardHoverChange]
  );

  // Smooth crossfade overlap: DOM card fades in over 140ms on top of Three.js before clearing Three.js
  useEffect(() => {
    if (phase !== 'ready' || !flight || flight.mode !== 'open') return undefined;
    const timer = setTimeout(() => {
      setFlight(null);
    }, 160);
    return () => clearTimeout(timer);
  }, [phase, flight]);

  // Safety fallback: ensure mobile devices never get stuck in 'opening' if WebGL/RAF is throttled
  useEffect(() => {
    if (!selection || phase !== 'opening') return undefined;
    const fallback = setTimeout(() => {
      setPhase('ready');
    }, 950);
    return () => clearTimeout(fallback);
  }, [selection, phase]);

  useLayoutEffect(() => {
    clearTimeout(savedTimerRef.current);
    savedTimerRef.current = 0;

    if (!selection) {
      setPhase('idle');
      setFlight(null);
      setFlipped(false);
      setMenuOpen(false);
      setCollectionId(CARD_COLLECTIONS[0].id);
      setActivePokemonId(null);
      setCardData(null);
      setDownloadState('idle');
      return undefined;
    }

    const nextDims = getCardDimensions();
    const cachedImg = artworkImgCache.get(selection.item.artworkUrl) || null;
    const cachedDetails = detailsCache.get(selection.item.id) || {
      id: selection.item.id,
      types: selection.item.types || [],
      genus: ''
    };
    let instantArtworkSrc = selection.item.artworkUrl;
    if (!cachedImg && selection.tileCanvas) {
      try {
        instantArtworkSrc = selection.tileCanvas.toDataURL();
      } catch {
        instantArtworkSrc = selection.item.artworkUrl;
      }
    }

    setDims(nextDims);
    setDetails(cachedDetails);
    setImgSrc(instantArtworkSrc);
    setFlipped(false);
    setMenuOpen(false);
    setCollectionId(CARD_COLLECTIONS[0].id);
    setActivePokemonId(selection.item.id);
    setCardData(null);
    setDownloadState('idle');
    openedAtRef.current = performance.now();
    backdropPointerDownRef.current = false;
    setPhase('opening');

    let layoutAlive = true;
    if (!cachedImg && selection.item.artworkUrl) {
      const hiResImg = new Image();
      hiResImg.crossOrigin = 'anonymous';
      hiResImg.onload = () => {
        if (hiResImg.naturalWidth > 0) {
          artworkImgCache.set(selection.item.artworkUrl, hiResImg);
          if (layoutAlive) {
            setImgSrc(selection.item.artworkUrl);
            setFlight(prev => (prev && prev.mode === 'open' ? { ...prev, artworkImg: hiResImg } : prev));
          }
        }
      };
      hiResImg.src = selection.item.artworkUrl;
    }

    const { offsetX, offsetY } = measureStageOffsets();

    flightSeqRef.current += 1;
    setFlight({
      id: flightSeqRef.current,
      mode: 'open',
      item: selection.item,
      rect: selection.rect,
      details: cachedDetails,
      artworkImg: cachedImg || selection.tileCanvas || null,
      cardW: nextDims.width,
      cardH: nextDims.height,
      targetCenterOffsetX: offsetX,
      targetCenterOffsetY: offsetY,
      startFlipped: false,
      lightMode
    });

    const onResize = () => setDims(getCardDimensions());
    window.addEventListener('resize', onResize);
    return () => {
      layoutAlive = false;
      window.removeEventListener('resize', onResize);
    };
  }, [selection, lightMode]);

  useEffect(
    () => () => {
      clearTimeout(savedTimerRef.current);
      window.clearTimeout(menuCloseTimerRef.current);
    },
    []
  );

  useEffect(() => {
    if (!selection) return undefined;
    const targetId = activePokemonId ?? selection.item.id;
    let active = true;

    const cached = detailsCache.get(targetId);
    if (cached) {
      setDetails(cached);
    } else {
      fetchPokemonDetails(targetId)
        .then(data => {
          if (active) {
            setDetails(data);
            if (targetId === selection.item.id) {
              setFlight(prev => (prev && prev.mode === 'open' ? { ...prev, details: data } : prev));
            }
          }
        })
        .catch(() => {});
    }

    fetchPokemonCardData(targetId)
      .then(data => {
        if (active) setCardData(prev => ({ ...data, varieties: prev?.varieties?.length ? prev.varieties : data.varieties }));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [selection, activePokemonId]);

  useEffect(() => {
    if (!selection) return undefined;
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        if (menuOpen) closeMenuNow();
        else startClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selection, menuOpen, closeMenuNow, startClose]);

  const handleDownload = async event => {
    event.stopPropagation();
    if (!selection || downloadState === 'busy') return;
    setDownloadState('busy');
    try {
      const targetId = activePokemonId ?? selection.item.id;
      const exportName = cardData?.name || selection.item.formattedName;
      await downloadPokemonRainbowCardPng(targetId, collectionId, exportName);
      setDownloadState('saved');
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setDownloadState('idle'), 1600);
    } catch (err) {
      console.error(err);
      setDownloadState('idle');
    }
  };

  if (!selection) {
    return (
      <ThreeCardFlight
        flight={flight}
        onFlightComplete={handleFlightComplete}
        loaderPhase={loaderPhase}
        getDockTarget={getDockTarget}
        onDockComplete={onDockComplete}
      />
    );
  }

  const { item } = selection;
  const targetId = activePokemonId ?? item.id;
  const activeCollection = getCollectionMeta(collectionId);
  const varieties = cardData?.varieties || [];
  const displayName =
    varieties.find(v => String(v.id) === String(targetId))?.label || cardData?.name || item.formattedName;
  const primaryType = details?.types?.[0];
  const auraColor = primaryType && TYPE_TINTS[primaryType] ? TYPE_TINTS[primaryType] : 'rgba(232, 235, 241, 0.16)';
  const numericDisplayId = typeof targetId === 'number' && targetId <= 9999 ? targetId : item.id;
  const paddedId = `#${String(numericDisplayId).padStart(4, '0')}`;
  const isReady = phase === 'ready';

  const resolvedFrontArtwork =
    targetId !== item.id || activeCollection.shiny
      ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${activeCollection.shiny ? 'shiny/' : ''}${targetId}.png`
      : imgSrc || item.artworkUrl;

  const selectCollection = nextCollectionId => {
    setCollectionId(nextCollectionId);
    closeMenuNow();
    playRareSparkleChime(nextCollectionId);
    if (!flipped) {
      playCardFlipWhoosh();
      setFlipped(true);
      onCardFlipChange?.(true);
    }
  };

  const selectVariety = nextId => {
    setActivePokemonId(nextId);
    setImgSrc(`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${nextId}.png`);
    closeMenuNow();
    if (!flipped) {
      playCardFlipWhoosh();
      setFlipped(true);
      onCardFlipChange?.(true);
    }
  };

  const frontFace = (
    <div className="pokemon-card-face pokemon-card-face--image" style={{ '--poke-aura': auraColor }}>
      <div className="pokemon-card-aura" />

      <div className="pokemon-front-top">
        <span className="pokemon-id-badge">
          <span className="pokemon-id-dot" />
          <span>{paddedId}</span>
        </span>
        {details?.types?.length ? (
          <div className="pokemon-types-row">
            {details.types.map(type => (
              <span
                key={type}
                className="pokemon-type-pill"
                style={TYPE_TINTS[type] ? { background: TYPE_TINTS[type] } : undefined}
              >
                {type}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="pokemon-artwork-wrap">
        <img
          src={resolvedFrontArtwork}
          alt={displayName}
          className="pokemon-artwork-img"
          onError={e => {
            if (e.currentTarget.src !== item.artworkUrl) {
              e.currentTarget.src = item.artworkUrl;
            } else if (e.currentTarget.src !== item.spriteUrl) {
              e.currentTarget.src = item.spriteUrl;
            }
          }}
        />
      </div>

      <div className="pokemon-front-bottom">
        <div>
          <h2 className="pokemon-front-name">{displayName}</h2>
          {details?.genus ? <div className="pokemon-front-genus">{details.genus}</div> : null}
        </div>
        <span className="pokemon-flip-hint">Click to flip ↻</span>
      </div>
    </div>
  );

  return (
    <>
      <ThreeCardFlight
        flight={flight}
        onFlightComplete={handleFlightComplete}
        loaderPhase={loaderPhase}
        getDockTarget={getDockTarget}
        onDockComplete={onDockComplete}
      />

      <div
        className="pokemon-modal-backdrop"
        onPointerDown={event => {
          backdropPointerDownRef.current = event.target === event.currentTarget;
        }}
        onPointerCancel={() => {
          backdropPointerDownRef.current = false;
        }}
        onClick={event => {
          const startedOnBackdrop = backdropPointerDownRef.current;
          backdropPointerDownRef.current = false;
          if (
            !shouldDismissModalOnBackdropClick({
              phase,
              pointerStartedOnBackdrop: startedOnBackdrop,
              targetIsBackdrop: event.target === event.currentTarget,
              elapsedSinceOpenMs: performance.now() - openedAtRef.current
            })
          ) {
            return;
          }
          if (menuOpen) closeMenuNow();
          else startClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={displayName}
      >
        <button
          type="button"
          className={`pokemon-back-btn${isReady ? ' pokemon-back-btn--visible' : ''}`}
          aria-label="Back to gallery"
          onPointerDown={event => event.stopPropagation()}
          onClick={event => {
            event.stopPropagation();
            startClose();
          }}
        >
          <ArrowLeft size={11} strokeWidth={2.3} aria-hidden="true" />
          <span>Back</span>
        </button>

        <div
          className={`pokemon-collection-wrap${isReady ? ' pokemon-collection-wrap--visible' : ''}`}
          onClick={event => event.stopPropagation()}
          onPointerEnter={handleMenuPointerEnter}
          onPointerLeave={handleMenuPointerLeave}
        >
          <button
            type="button"
            className={`pokemon-collection-btn${menuOpen ? ' pokemon-collection-btn--open' : ''}`}
            onClick={() => {
              window.clearTimeout(menuCloseTimerRef.current);
              menuCloseTimerRef.current = 0;
              if (menuOpen && menuHoverOpenedRef.current) {
                menuHoverOpenedRef.current = false;
                return;
              }
              menuHoverOpenedRef.current = false;
              setMenuOpen(open => !open);
            }}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <span className="pokemon-collection-label">
              {COLLECTION_MINIMAL_LABELS[activeCollection.id]?.label || activeCollection.shortName}
            </span>
            {varieties.length > 1 ? (
              <span className="pokemon-collection-count">+{varieties.length - 1}</span>
            ) : null}
            <svg
              className={`pokemon-collection-caret${menuOpen ? ' pokemon-collection-caret--open' : ''}`}
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {menuOpen ? (
            <div className="pokemon-collection-popover">
              <div className="pokemon-collection-menu" role="menu" aria-label="Card collections and forms">
              <div className="pokemon-collection-columns">
                {[
                  {
                    title: 'Modern',
                    items: CARD_COLLECTIONS.filter(col => MODERN_COLLECTION_IDS.has(col.id))
                  },
                  {
                    title: 'Vintage',
                    items: CARD_COLLECTIONS.filter(col => !MODERN_COLLECTION_IDS.has(col.id))
                  }
                ].map(group => (
                  <div key={group.title} className="pokemon-collection-col">
                    <div className="pokemon-collection-section">{group.title}</div>
                    <div className="pokemon-collection-list">
                      {group.items.map(col => {
                        const active = col.id === collectionId;
                        const meta = COLLECTION_MINIMAL_LABELS[col.id];
                        return (
                          <button
                            key={col.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            className={`pokemon-collection-item${active ? ' pokemon-collection-item--active' : ''}`}
                            onClick={() => selectCollection(col.id)}
                          >
                            <span className="pokemon-collection-item-name">
                              {meta?.label || col.shortName}
                            </span>
                            <span className="pokemon-collection-item-tag">
                              {meta?.code || col.setCode}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {varieties.length > 1 ? (
                <>
                  <div className="pokemon-collection-divider" />
                  <div className="pokemon-collection-col">
                    <div className="pokemon-collection-section">Forms</div>
                    <div className="pokemon-collection-forms-grid">
                      {varieties.map(v => {
                        const active = String(v.id) === String(targetId);
                        return (
                          <button
                            key={v.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            className={`pokemon-collection-item${active ? ' pokemon-collection-item--active' : ''}`}
                            onClick={() => selectVariety(v.id)}
                          >
                            <span className="pokemon-collection-item-name">{v.label}</span>
                            {v.isDefault ? (
                              <span className="pokemon-collection-item-tag">Base</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div
          ref={stageRef}
          className={`pokemon-card-stage${isReady ? ' pokemon-card-stage--ready' : ''}`}
          style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
          onPointerEnter={() => onCardHoverChange?.(true)}
          onPointerLeave={() => onCardHoverChange?.(false)}
          onClick={event => event.stopPropagation()}
        >
          <PokemonRainbowCard
            key={item.id}
            pokemonId={targetId}
            pokemonName={displayName}
            collectionId={collectionId}
            width={dims.width}
            radius={22}
            frontContent={frontFace}
            flipped={flipped}
            onFlipChange={next => {
              playCardFlipWhoosh();
              if (next) playRareSparkleChime(collectionId);
              setFlipped(next);
              onCardFlipChange?.(next);
            }}
          />
        </div>

        <div className="pokemon-download-group">
          <button
            type="button"
            className={`pokemon-download-btn${isReady ? ' pokemon-download-btn--visible' : ''}`}
            onClick={handleDownload}
            disabled={downloadState === 'busy'}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>
              {downloadState === 'busy'
                ? 'Preparing Card…'
                : downloadState === 'saved'
                  ? 'Downloaded ✓'
                  : 'Download Card'}
            </span>
          </button>
          <p className={`pokemon-download-note${isReady ? ' pokemon-download-note--visible' : ''}`}>
            Fan-made showcase render — personal, non-commercial use only.
          </p>
        </div>
      </div>
    </>
  );
};

export default PokemonModal;
