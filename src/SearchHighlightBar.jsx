import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Search, X } from 'lucide-react';
import MegaMenu from '@/components/ui/mega-menu';
import {
  TYPE_COLORS,
  TYPE_MAP,
  computeTypeCounts,
  findExactPokemonMatch,
  searchPokemonItems
} from './lib/pokemonFilters';
import { buildPokemonTypeMegaMenuItem } from './lib/pokemonTypeMenu';
import './SearchHighlightBar.css';

export { TYPE_COLORS };

const formatTypesSubtitle = types => {
  if (!Array.isArray(types) || types.length === 0) return 'Pokémon species';
  return types.map(t => t[0].toUpperCase() + t.slice(1)).join(' · ');
};

const SearchHighlightBar = ({
  visible = false,
  uiHidden = false,
  onToggleUiHidden,
  pokemonItems = [],
  activeType = 'all',
  onTypeChange,
  onSelectPokemon,
  onInteractionChange,
  onClearHighlight,
  bgModes = [],
  bgMode = 'hex',
  onBgModeChange
}) => {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const interacting = focused || menuOpen || Boolean(query.trim());
  useEffect(() => {
    onInteractionChange?.(interacting);
  }, [interacting, onInteractionChange]);

  const inputRef = useRef(null);

  const typeCounts = useMemo(() => computeTypeCounts(pokemonItems), [pokemonItems]);

  const typeMenuItems = useMemo(
    () => [buildPokemonTypeMegaMenuItem({ activeType, typeCounts, onTypeChange })],
    [activeType, typeCounts, onTypeChange]
  );

  const matches = useMemo(
    () => searchPokemonItems(pokemonItems, query, 6),
    [query, pokemonItems]
  );

  const pickItem = item => {
    if (!item) return;
    setQuery(item.formattedName);
    setFocused(false);
    inputRef.current?.blur();
    onSelectPokemon?.(item);
  };

  const handleInputChange = e => {
    const next = e.target.value;
    setQuery(next);
    const cleaned = next.trim().toLowerCase().replace(/^#/, '');
    if (!cleaned) {
      onClearHighlight?.();
      return;
    }
    const exact = findExactPokemonMatch(pokemonItems, next);
    if (exact) {
      onSelectPokemon?.(exact);
    }
  };

  const handleKeyDown = e => {
    if (e.key === 'Enter' && matches.length > 0) {
      e.preventDefault();
      pickItem(matches[0]);
    } else if (e.key === 'Escape') {
      setFocused(false);
      inputRef.current?.blur();
    }
  };

  const handleClear = () => {
    setQuery('');
    setFocused(false);
    onClearHighlight?.();
    inputRef.current?.focus();
  };

  return (
    <>
      <div className={`hud-edge-fade hud-edge-fade--top${visible ? ' hud-edge-fade--visible' : ''}`} aria-hidden="true" />
      <div className={`hud-edge-fade hud-edge-fade--bottom${visible && !uiHidden ? ' hud-edge-fade--visible' : ''}`} aria-hidden="true" />

      <header className={`pokeprism-hud${visible ? ' pokeprism-hud--visible' : ''}${uiHidden ? ' pokeprism-hud--ui-hidden' : ''}`}>
        <div className="pokeprism-brand">
          <h1 className="pokeprism-wordmark">PokéPrismm</h1>
        </div>

        <div className="pokeprism-top-right">
          <div className="bg-switcher-group">
            {bgModes.length > 0 && !uiHidden ? (
              <nav className="bg-switcher bg-switcher--visible" role="group" aria-label="Background style">
                {bgModes.map(mode => {
                  const isActive = bgMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      className={`bg-switcher-btn${isActive ? ' bg-switcher-btn--active' : ''}`}
                      aria-pressed={isActive}
                      onClick={() => onBgModeChange?.(mode.id)}
                    >
                      {isActive ? (
                        <motion.span
                          layoutId="bgModeActivePill"
                          className="bg-switcher-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className="bg-switcher-label">{mode.label}</span>
                    </button>
                  );
                })}
              </nav>
            ) : null}

            <button
              type="button"
              className={`ui-visibility-btn${uiHidden ? ' ui-visibility-btn--hidden-mode' : ''}`}
              onClick={onToggleUiHidden}
              aria-pressed={uiHidden}
              aria-label={uiHidden ? 'Show UI controls' : 'Hide UI controls'}
              title={uiHidden ? 'Show UI' : 'Hide UI'}
            >
              {uiHidden ? (
                <EyeOff size={13} strokeWidth={2.1} aria-hidden="true" />
              ) : (
                <Eye size={13} strokeWidth={2.1} aria-hidden="true" />
              )}
            </button>
          </div>

          {!uiHidden ? (
            <div className="pokeprism-controls">
            <div className="pokeprism-search-box">
              <Search className="pokeprism-search-icon" size={12} strokeWidth={2.2} aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                className="pokeprism-search-input"
                placeholder="Search…"
                aria-label="Search Pokémon by name or ID"
                value={query}
                onFocus={() => setFocused(true)}
                onBlur={() => setTimeout(() => setFocused(false), 160)}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
              />
              {query ? (
                <button
                  type="button"
                  className="pokeprism-search-clear"
                  aria-label="Clear search"
                  onClick={handleClear}
                >
                  <X size={10} strokeWidth={2.4} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <span className="pokeprism-divider" aria-hidden="true" />

            <MegaMenu
              items={typeMenuItems}
              size="sm"
              align="right"
              className="pokeprism-megamenu-host"
              onOpenChange={open => {
                setMenuOpen(open);
                if (open) setFocused(false);
              }}
            />

            {focused && matches.length > 0 ? (
              <div className="pokeprism-search-dropdown" role="listbox" aria-label="Search suggestions">
                <div className="pokeprism-popover-heading">
                  <span>Matching Pokémon</span>
                  <span className="pokeprism-popover-count">{matches.length}</span>
                </div>
                <div className="pokeprism-search-list">
                  {matches.map((item, idx) => {
                    const dotColor = TYPE_MAP[item.types?.[0]]?.dot || '#e2e8f0';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={idx === 0}
                        className={`pokeprism-search-option${idx === 0 ? ' pokeprism-search-option--active' : ''}`}
                        onMouseDown={e => {
                          e.preventDefault();
                          pickItem(item);
                        }}
                      >
                        <span className="pokeprism-search-option-body">
                          <span className="pokeprism-search-option-top">
                            <span
                              className="pokeprism-type-dot"
                              style={{ background: dotColor, color: dotColor }}
                            />
                            <span className="pokeprism-search-option-name">{item.formattedName}</span>
                          </span>
                          <span className="pokeprism-search-option-sub">
                            {formatTypesSubtitle(item.types)}
                          </span>
                        </span>
                        <span className="pokeprism-search-option-id">
                          #{String(item.id).padStart(4, '0')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            </div>
          ) : null}
        </div>
      </header>
    </>
  );
};

export default SearchHighlightBar;
