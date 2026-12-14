import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import {
  computeScrollFadeState,
  type ScrollFadeState,
} from "@/lib/scrollFade";

const DEFAULT_CONTACT_EMAIL = "admeliora007@gmail.com";

const INITIAL_SCROLL_STATE: ScrollFadeState = {
  isScrollable: false,
  canScrollUp: false,
  canScrollDown: false,
  topFade: 0,
  bottomFade: 0,
};

export interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
  onTour: () => void;
  contactEmail?: string;
}

const CreditsModal = ({
  open,
  onClose,
  onTour,
  contactEmail = DEFAULT_CONTACT_EMAIL,
}: CreditsModalProps) => {
  const emailHref = `mailto:${encodeURIComponent(contactEmail)}`;
  const prefersReducedMotion = useReducedMotion();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollState, setScrollState] =
    useState<ScrollFadeState>(INITIAL_SCROLL_STATE);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const next = computeScrollFadeState({
      scrollTop: el.scrollTop,
      clientHeight: el.clientHeight,
      scrollHeight: el.scrollHeight,
      fadeDistancePx: 28,
      edgeTolerancePx: 3,
    });
    setScrollState((prev) =>
      prev.isScrollable === next.isScrollable &&
      prev.canScrollUp === next.canScrollUp &&
      prev.canScrollDown === next.canScrollDown &&
      prev.topFade === next.topFade &&
      prev.bottomFade === next.bottomFade
        ? prev
        : next
    );
  }, []);

  const handleScrollDownHint = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      top: Math.max(140, Math.round(el.clientHeight * 0.55)),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = 0;
    }
    const frameId = window.requestAnimationFrame(updateScrollState);
    const settleTimer = window.setTimeout(updateScrollState, 240);
    window.addEventListener("resize", updateScrollState);

    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", updateScrollState);
      observer?.disconnect();
    };
  }, [open, updateScrollState]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="credits-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="fixed inset-0 z-[55] flex items-center justify-center bg-[#0f0b17]/60 p-4 backdrop-blur-[4px] light:bg-white/64"
          role="dialog"
          aria-modal="true"
          aria-labelledby="credits-modal-title"
          onClick={onClose}
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          <motion.div
            key="credits-card"
            initial={{ opacity: 0, y: 10, scale: 0.975 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-h-[min(80vh,460px)] w-[min(600px,92vw)] flex-col overflow-hidden rounded-[18px] border border-[#d4879f]/22 bg-[#1a1625] text-[#f6eef2] shadow-[0_26px_68px_rgba(7,4,13,0.72),inset_0_1px_0_rgba(255,228,238,0.08)] light:border-[#b34b69]/22 light:bg-white light:text-[#281a22] light:shadow-[0_22px_56px_rgba(135,48,74,0.14),inset_0_1px_0_rgba(255,255,255,0.98)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Compact Header */}
            <div className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b border-[#d4879f]/15 bg-[#1a1625] px-5 py-3 light:border-[#b34b69]/14 light:bg-white">
              <div className="flex min-w-0 items-baseline gap-2">
                <h2
                  id="credits-modal-title"
                  className="m-0 shrink-0 font-[family-name:var(--font-display)] text-[15.5px] font-bold leading-none tracking-[-0.02em] text-[#f6e9ef] light:text-[#9e3b58]"
                >
                  PokéPrismm
                </h2>
                <span
                  aria-hidden="true"
                  className="text-[11px] text-[#a38fa8]/55 light:text-[#a3697b]/55"
                >
                  ·
                </span>
                <span className="truncate text-[11px] font-medium leading-none text-[#a38fa8] light:text-[#a3697b]">
                  Credits &amp; Info
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Credits & Info"
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-[#d4879f]/22 bg-[#c45a79]/14 px-2 text-[10.5px] font-medium text-[#f6eef2] transition-colors hover:border-[#bf5473] hover:bg-[#b54b6a] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c45a79]/45 light:border-[#b34b69]/22 light:bg-[#b34b69]/08 light:text-[#5d4552] light:hover:border-[#b14766] light:hover:bg-[#b14766] light:hover:text-white"
              >
                <X className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            {/* Scrollable Body with Hidden Scrollbar, Dynamic Edge Fades & Scroll Cue */}
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
              {/* Top Fade Veil */}
              <div
                aria-hidden="true"
                data-credits-fade="top"
                data-fade-active={scrollState.canScrollUp ? "true" : "false"}
                style={{ opacity: scrollState.topFade }}
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-14 bg-gradient-to-b from-[#1a1625] via-[#1a1625]/88 to-transparent transition-opacity duration-200 light:from-white light:via-white/90 light:to-transparent"
              />

              <div
                ref={scrollRef}
                onScroll={updateScrollState}
                data-credits-scroll="body"
                className="credits-scroll-area min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pt-4 pb-11"
              >
                <button type="button" className="tour-replay" onClick={onTour}>Replay gallery tour ↗</button>
                {/* Section 1 — Disclaimer & Terms */}
                <section aria-labelledby="credits-disclaimer-heading">
                  <h3
                    id="credits-disclaimer-heading"
                    className="m-0 mb-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#a38fa8] light:text-[#a3697b]"
                  >
                    Disclaimer &amp; Terms
                  </h3>
                  <div className="space-y-2 rounded-[12px] border border-[#d4879f]/14 bg-[#241e33]/65 px-4 py-3 text-[11.5px] leading-[1.6] text-[#d6cad6] light:border-[#b34b69]/14 light:bg-[#faf6f8] light:text-[#4b3742]">
                    <p className="m-0">
                      PokéPrismm is an unofficial, non-commercial fan project
                      built strictly for creative coding and portfolio showcase
                      purposes. It is not affiliated with, endorsed, or
                      sponsored by The Pokémon Company, Nintendo, Creatures
                      Inc., or GAME FREAK inc.
                    </p>
                    <p className="m-0">
                      Pokémon, character names, and official artwork are
                      trademarks and copyrights of © Pokémon. © 1995–2026
                      Nintendo / Creatures Inc. / GAME FREAK inc. All rights
                      belong to their respective owners.
                    </p>
                    <p className="m-0">
                      Exported PNG cards are fan-made visual renders for
                      personal, non-commercial use only. No ads, monetization,
                      user accounts, or analytics trackers are added by this app. Hosting and external services may process request data. See our privacy notice.
                    </p>
                  </div>
                </section>

                <section className="text-sm space-y-2">
                  <h3>Music &amp; policies</h3>
                  <p>“Overworld modern loop” by F_kaiba / Zuki_desu, used under CC BY 4.0. Playback volume, looping and fades are applied in this app.</p>
                  <p><a href="https://opengameart.org/content/overworld-modern-loop" target="_blank" rel="noreferrer">Original track</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">Music license</a> · <a href="/policies.html" target="_blank" rel="noreferrer">Privacy, terms &amp; rights requests</a></p>
                </section>
                {/* Section 2 — Credits */}
                <section aria-labelledby="credits-attributions-heading">
                  <h3
                    id="credits-attributions-heading"
                    className="m-0 mb-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#a38fa8] light:text-[#a3697b]"
                  >
                    Credits
                  </h3>
                  <dl className="m-0 divide-y divide-[#d4879f]/12 rounded-[12px] border border-[#d4879f]/14 bg-[#241e33]/40 px-4 py-1 text-[11.5px] light:divide-[#b34b69]/12 light:border-[#b34b69]/14 light:bg-white">
                    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-3">
                      <dt className="w-[108px] shrink-0 font-semibold text-[#f3e6ec] light:text-[#281a22]">
                        Data &amp; Sprites
                      </dt>
                      <dd className="m-0 leading-relaxed text-[#cfc1cf] light:text-[#5d4552]">
                        <a
                          href="https://pokeapi.co/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#e285a0] underline decoration-[#e285a0]/40 underline-offset-[3px] transition-colors hover:text-white light:text-[#a63f5d] light:decoration-[#a63f5d]/35 light:hover:text-[#7f2a44]"
                        >
                          <span>PokéAPI</span>
                          <ArrowUpRight
                            className="h-2.5 w-2.5"
                            aria-hidden="true"
                          />
                        </a>{" "}
                        &amp;{" "}
                        <a
                          href="https://github.com/PokeAPI/sprites"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#e285a0] underline decoration-[#e285a0]/40 underline-offset-[3px] transition-colors hover:text-white light:text-[#a63f5d] light:decoration-[#a63f5d]/35 light:hover:text-[#7f2a44]"
                        >
                          <span>GitHub PokéAPI Sprites</span>
                          <ArrowUpRight
                            className="h-2.5 w-2.5"
                            aria-hidden="true"
                          />
                        </a>{" "}
                        <span className="text-[#96859e] light:text-[#967d8a]">
                          (locally cached index)
                        </span>
                      </dd>
                    </div>

                    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-3">
                      <dt className="w-[108px] shrink-0 font-semibold text-[#f3e6ec] light:text-[#281a22]">
                        Color System
                      </dt>
                      <dd className="m-0 leading-relaxed text-[#cfc1cf] light:text-[#5d4552]">
                        <a
                          href="https://sanzo-wada.dmbk.io/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#e285a0] underline decoration-[#e285a0]/40 underline-offset-[3px] transition-colors hover:text-white light:text-[#a63f5d] light:decoration-[#a63f5d]/35 light:hover:text-[#7f2a44]"
                        >
                          <span>
                            Sanzo Wada — A Dictionary of Color Combinations
                          </span>
                          <ArrowUpRight
                            className="h-2.5 w-2.5"
                            aria-hidden="true"
                          />
                        </a>
                      </dd>
                    </div>

                    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-3">
                      <dt className="w-[108px] shrink-0 font-semibold text-[#f3e6ec] light:text-[#281a22]">
                        Built With
                      </dt>
                      <dd className="m-0 leading-relaxed text-[#cfc1cf] light:text-[#5d4552]">
                        React 19, Three.js, Custom GLSL Shaders, Tailwind CSS
                        v4, Motion, Lucide Icons, Web Audio API
                      </dd>
                    </div>

                    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-3">
                      <dt className="w-[108px] shrink-0 font-semibold text-[#f3e6ec] light:text-[#281a22]">
                        Fonts
                      </dt>
                      <dd className="m-0 leading-relaxed text-[#cfc1cf] light:text-[#5d4552]">
                        <a
                          href="https://fonts.google.com/specimen/Plus+Jakarta+Sans"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#e285a0] underline decoration-[#e285a0]/40 underline-offset-[3px] transition-colors hover:text-white light:text-[#a63f5d] light:decoration-[#a63f5d]/35 light:hover:text-[#7f2a44]"
                        >
                          <span>Plus Jakarta Sans</span>
                          <ArrowUpRight
                            className="h-2.5 w-2.5"
                            aria-hidden="true"
                          />
                        </a>{" "}
                        &amp;{" "}
                        <a
                          href="https://fonts.google.com/specimen/Outfit"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#e285a0] underline decoration-[#e285a0]/40 underline-offset-[3px] transition-colors hover:text-white light:text-[#a63f5d] light:decoration-[#a63f5d]/35 light:hover:text-[#7f2a44]"
                        >
                          <span>Outfit</span>
                          <ArrowUpRight
                            className="h-2.5 w-2.5"
                            aria-hidden="true"
                          />
                        </a>
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>

              {/* Bottom Fade Veil */}
              <div
                aria-hidden="true"
                data-credits-fade="bottom"
                data-fade-active={scrollState.canScrollDown ? "true" : "false"}
                style={{ opacity: scrollState.bottomFade }}
                className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-t from-[#1a1625] via-[#1a1625]/90 to-transparent transition-opacity duration-200 light:from-white light:via-white/92 light:to-transparent"
              />

              {/* Subtle Scroll-Down Arrow Cue */}
              <AnimatePresence>
                {scrollState.canScrollDown ? (
                  <motion.button
                    key="credits-scroll-down-cue"
                    type="button"
                    onClick={handleScrollDownHint}
                    aria-label="Scroll down for more credits"
                    initial={{ opacity: 0, y: 4, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.9 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute bottom-2 left-1/2 z-20 inline-flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-[#d4879f]/28 bg-[#241e33] text-[#e285a0] shadow-[0_6px_16px_rgba(7,4,13,0.52),inset_0_1px_0_rgba(255,228,238,0.12)] transition-colors hover:border-[#bf5473] hover:bg-[#b54b6a] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c45a79]/50 light:border-[#b34b69]/24 light:bg-white light:text-[#a63f5d] light:shadow-[0_4px_14px_rgba(135,48,74,0.14),inset_0_1px_0_rgba(255,255,255,0.98)] light:hover:border-[#b14766] light:hover:bg-[#b14766] light:hover:text-white"
                  >
                    <span className="credits-arrow-float inline-flex items-center justify-center">
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </motion.button>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="relative z-20 shrink-0 border-t border-[#d4879f]/15 bg-[#1a1625] px-5 py-3 text-[11px] leading-relaxed text-[#a897b0] light:border-[#b34b69]/14 light:bg-white light:text-[#7c6270]">
              Rights holder or removal request? Contact{" "}
              <a
                href={emailHref}
                className="font-semibold text-[#e285a0] underline decoration-[#e285a0]/40 underline-offset-[3px] transition-colors hover:text-white light:text-[#a63f5d] light:hover:text-[#7f2a44]"
              >
                {contactEmail}
              </a>{" "}
              for immediate action.
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};

export default CreditsModal;