import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type MegaMenuSubItem = {
  id?: string;
  label: string;
  description?: string;
  meta?: string | number;
  icon?: React.ElementType;
  accentColor?: string;
  href?: string;
  active?: boolean;
  onSelect?: () => void;
};

export type MegaMenuHeaderAction = {
  label: string;
  meta?: string | number;
  active?: boolean;
  onSelect: () => void;
};

export type MegaMenuItem = {
  id: number;
  label: string;
  ariaLabel?: string;
  accentColor?: string;
  active?: boolean;
  headerAction?: MegaMenuHeaderAction;
  subMenus?: {
    title: string;
    items: MegaMenuSubItem[];
  }[];
  link?: string;
  onClick?: () => void;
};

export interface MegaMenuProps extends React.HTMLAttributes<HTMLUListElement> {
  items: MegaMenuItem[];
  className?: string;
  align?: "left" | "right";
  size?: "sm" | "md";
  onOpenChange?: (open: boolean) => void;
}

const MegaMenu = React.forwardRef<HTMLUListElement, MegaMenuProps>(
  (
    {
      items,
      className,
      align = "left",
      size = "md",
      onOpenChange,
      ...props
    },
    ref
  ) => {
    const [openMenu, setOpenMenu] = React.useState<string | null>(null);
    const [isHover, setIsHover] = React.useState<number | null>(null);
    const rootRef = React.useRef<HTMLUListElement | null>(null);
    const hoverCloseTimerRef = React.useRef<number>(0);
    const hoverOpenedRef = React.useRef<boolean>(false);
    const isCompact = size === "sm";

    const setMergedRef = React.useCallback(
      (node: HTMLUListElement | null) => {
        rootRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    const setMenuState = React.useCallback(
      (next: string | null) => {
        setOpenMenu((prev) => {
          if (prev !== next) {
            onOpenChange?.(Boolean(next));
          }
          return next;
        });
      },
      [onOpenChange]
    );

    const closeNow = React.useCallback(() => {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = 0;
      hoverOpenedRef.current = false;
      setMenuState(null);
    }, [setMenuState]);

    const handleHoverEnter = (menuLabel: string) => {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = 0;
      if (!openMenu) {
        hoverOpenedRef.current = true;
      }
      setMenuState(menuLabel);
    };

    const handleHoverLeave = () => {
      window.clearTimeout(hoverCloseTimerRef.current);
      if (!hoverOpenedRef.current) return;
      hoverCloseTimerRef.current = window.setTimeout(() => {
        closeNow();
      }, 140);
    };

    React.useEffect(() => {
      return () => window.clearTimeout(hoverCloseTimerRef.current);
    }, []);

    React.useEffect(() => {
      if (!openMenu) return undefined;
      const onPointerDown = (event: PointerEvent) => {
        if (
          rootRef.current &&
          !rootRef.current.contains(event.target as Node)
        ) {
          closeNow();
        }
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          closeNow();
        }
      };
      window.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("keydown", onKeyDown);
      return () => {
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("keydown", onKeyDown);
      };
    }, [openMenu, closeNow]);

    return (
      <ul
        ref={setMergedRef}
        className={cn(
          "relative m-0 flex list-none items-center space-x-0 p-0",
          className
        )}
        {...props}
      >
        {items.map((navItem) => {
          const isOpen = openMenu === navItem.label;
          const hasSubMenus = Boolean(
            navItem.subMenus && navItem.subMenus.length > 0
          );
          const isTriggerActive = Boolean(navItem.active);

          return (
            <li
              key={navItem.id}
              className="relative"
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch" && hasSubMenus) {
                  handleHoverEnter(navItem.label);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "touch" && hasSubMenus) {
                  handleHoverLeave();
                }
              }}
            >
              <button
                type="button"
                aria-expanded={hasSubMenus ? isOpen : undefined}
                aria-haspopup={hasSubMenus ? "menu" : undefined}
                aria-label={navItem.ariaLabel || navItem.label}
                className={cn(
                  "group relative flex items-center justify-center whitespace-nowrap transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C45A79]/45 light:focus-visible:ring-[#B14766]/35",
                  isCompact
                    ? "h-[25px] gap-1 rounded-full px-2.5 text-[12px] font-medium tracking-[-0.01em]"
                    : "gap-1 px-4 py-1.5 text-sm",
                  isTriggerActive
                    ? "bg-gradient-to-b from-[#BF5473] to-[#A33D5B] font-semibold text-white shadow-[0_2px_12px_rgba(182,74,106,0.34)] light:from-[#B84E6C] light:to-[#9F3A58] light:text-white light:shadow-[0_2px_10px_rgba(174,69,99,0.26)]"
                    : isOpen
                      ? "text-[#FAF2F5] light:text-[#9B3956]"
                      : "text-[#CEC2CE] hover:text-[#FAF2F5] light:text-[#5B4552] light:hover:text-[#9B3956]"
                )}
                onMouseEnter={() => setIsHover(navItem.id)}
                onMouseLeave={() => setIsHover(null)}
                onClick={() => {
                  if (!hasSubMenus) {
                    navItem.onClick?.();
                    return;
                  }
                  window.clearTimeout(hoverCloseTimerRef.current);
                  hoverCloseTimerRef.current = 0;
                  if (isOpen && hoverOpenedRef.current) {
                    hoverOpenedRef.current = false;
                    return;
                  }
                  hoverOpenedRef.current = false;
                  setMenuState(isOpen ? null : navItem.label);
                }}
              >
                {navItem.accentColor ? (
                  <span
                    className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: navItem.accentColor }}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="relative z-10">{navItem.label}</span>
                {hasSubMenus ? (
                  <ChevronDown
                    className={cn(
                      "relative z-10 transition-transform duration-200",
                      isCompact ? "h-3 w-3 opacity-75" : "h-4 w-4",
                      isOpen ? "rotate-180 opacity-100" : ""
                    )}
                    aria-hidden="true"
                  />
                ) : null}
                {!isTriggerActive && (isHover === navItem.id || isOpen) ? (
                  <motion.div
                    layoutId="hover-bg"
                    transition={{ type: "spring", stiffness: 520, damping: 36 }}
                    className="pointer-events-none absolute inset-0 size-full bg-[#C45A79]/18 light:bg-[#B34B69]/10"
                    style={{ borderRadius: 99 }}
                  />
                ) : null}
              </button>

              <AnimatePresence>
                {isOpen && hasSubMenus && navItem.subMenus ? (
                  <motion.div
                    initial={{ opacity: 0, y: -5, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.985 }}
                    transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      "absolute top-full z-40 pt-2",
                      align === "right" ? "right-0" : "left-0"
                    )}
                  >
                    <motion.div
                      role="menu"
                      aria-label={navItem.ariaLabel || `${navItem.label} menu`}
                      className={cn(
                        "border border-[#D4879F]/20 bg-[#1B1726]/95 text-[#F6EEF2] shadow-[0_18px_48px_rgba(9,6,15,0.66)] backdrop-blur-xl light:border-[#B34B69]/22 light:bg-white/97 light:text-[#231922] light:shadow-[0_16px_42px_rgba(130,45,70,0.12)]",
                        isCompact
                          ? "w-[228px] max-w-[calc(100vw-28px)] p-2 sm:w-[244px]"
                          : "w-max p-4"
                      )}
                      style={{
                        borderRadius: isCompact ? 12 : 16,
                      }}
                      layoutId="menu"
                    >
                      {navItem.headerAction ? (
                        <div className="mb-1.5 border-b border-[#D4879F]/15 pb-1.5 light:border-[#B34B69]/14">
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={Boolean(navItem.headerAction.active)}
                            onClick={() => {
                              navItem.headerAction?.onSelect();
                              closeNow();
                            }}
                            className={cn(
                              "flex w-full items-center justify-between rounded-[7px] px-2 py-1 text-left transition-colors duration-150",
                              navItem.headerAction.active
                                ? "bg-[#B54B6A] text-white light:bg-[#B14766] light:text-white"
                                : "text-[#D9CCD8] hover:bg-[#C45A79]/14 hover:text-white light:text-[#4D3844] light:hover:bg-[#B34B69]/10 light:hover:text-[#963653]"
                            )}
                          >
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[-0.01em]">
                              <span>{navItem.headerAction.label}</span>
                              {navItem.headerAction.active ? (
                                <Check
                                  className="h-2.5 w-2.5 opacity-90"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </span>
                            {navItem.headerAction.meta !== undefined ? (
                              <span
                                className={cn(
                                  "text-[10px] tabular-nums",
                                  navItem.headerAction.active
                                    ? "text-white/85"
                                    : "text-[#95849D] light:text-[#9E8490]"
                                )}
                              >
                                {navItem.headerAction.meta}
                              </span>
                            ) : null}
                          </button>
                        </div>
                      ) : null}

                      <div
                        className={cn(
                          isCompact
                            ? "grid grid-cols-2 gap-x-2 gap-y-1"
                            : "flex w-fit shrink-0 space-x-9 overflow-hidden"
                        )}
                      >
                        {navItem.subMenus.map((sub) => (
                          <motion.div
                            layout
                            className="min-w-0 w-full"
                            key={sub.title}
                          >
                            <h3
                              className={cn(
                                isCompact
                                  ? "mb-1 px-2 text-[9px] font-semibold uppercase tracking-[0.13em] text-[#9A88A2] light:text-[#A3697B]"
                                  : "mb-4 text-sm font-medium capitalize text-[#9A88A2] light:text-[#A3697B]"
                              )}
                            >
                              {sub.title}
                            </h3>
                            <ul
                              className={cn(
                                "m-0 list-none p-0",
                                isCompact ? "space-y-0.5" : "space-y-6"
                              )}
                            >
                              {sub.items.map((item) => {
                                const Icon = item.icon;
                                const isActiveItem = Boolean(item.active);

                                const inner = (
                                  <>
                                    {Icon ? (
                                      <div
                                        className={cn(
                                          "flex shrink-0 items-center justify-center border transition-colors duration-200",
                                          isCompact
                                            ? "size-5 rounded"
                                            : "size-9 rounded-md",
                                          isActiveItem
                                            ? "border-white/30 bg-white/15 text-white"
                                            : "border-[#D4879F]/25 text-[#E5D5DE] group-hover:border-[#C45A79] group-hover:bg-[#C45A79] group-hover:text-white light:border-[#B34B69]/20 light:text-[#4D3844] light:group-hover:border-[#B14766] light:group-hover:bg-[#B14766] light:group-hover:text-white"
                                        )}
                                      >
                                        <Icon
                                          className={cn(
                                            "flex-none",
                                            isCompact ? "h-3 w-3" : "h-5 w-5"
                                          )}
                                          aria-hidden="true"
                                        />
                                      </div>
                                    ) : null}
                                    <div
                                      className={cn(
                                        "min-w-0 flex-1",
                                        isCompact
                                          ? "flex items-center justify-between gap-1.5"
                                          : "w-max leading-5"
                                      )}
                                    >
                                      <div className="min-w-0">
                                        <p
                                          className={cn(
                                            "flex items-center gap-1.5 truncate",
                                            isCompact
                                              ? isActiveItem
                                                ? "text-[11px] font-semibold leading-tight text-white"
                                                : "text-[11px] font-medium leading-tight text-[#DFD4E0] group-hover:text-white light:text-[#3A2833] light:group-hover:text-[#963653]"
                                              : "shrink-0 text-sm font-medium text-[#F6EEF2] light:text-[#231922]"
                                          )}
                                        >
                                          <span className="truncate">
                                            {item.label}
                                          </span>
                                          {isCompact &&
                                          !Icon &&
                                          item.accentColor ? (
                                            <span
                                              className="h-1 w-1 shrink-0 rounded-full opacity-80"
                                              style={{
                                                backgroundColor:
                                                  item.accentColor,
                                              }}
                                              aria-hidden="true"
                                            />
                                          ) : null}
                                        </p>
                                        {!isCompact && item.description ? (
                                          <p className="shrink-0 text-xs text-[#9E8EA8] transition-colors duration-200 group-hover:text-white light:text-[#7D6674] light:group-hover:text-[#231922]">
                                            {item.description}
                                          </p>
                                        ) : null}
                                      </div>
                                      {item.meta !== undefined ? (
                                        <span
                                          className={cn(
                                            "shrink-0 tabular-nums",
                                            isCompact
                                              ? isActiveItem
                                                ? "text-[10px] font-medium text-white/85"
                                                : "text-[10px] font-normal text-[#8E7D98] group-hover:text-[#DFC5D0] light:text-[#A48B96] light:group-hover:text-[#963653]"
                                              : "text-xs text-[#8E7D98]"
                                          )}
                                        >
                                          {item.meta}
                                        </span>
                                      ) : null}
                                    </div>
                                  </>
                                );

                                return (
                                  <li key={item.id || item.label}>
                                    {item.onSelect ? (
                                      <button
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={isActiveItem}
                                        onClick={() => {
                                          item.onSelect?.();
                                          closeNow();
                                        }}
                                        className={cn(
                                          "group flex w-full items-center text-left transition-colors duration-150",
                                          isCompact
                                            ? "gap-1.5 rounded-[7px] px-2 py-[4px]"
                                            : "items-start space-x-3",
                                          isActiveItem
                                            ? "bg-[#B54B6A] text-white light:bg-[#B14766] light:text-white"
                                            : "hover:bg-[#C45A79]/14 light:hover:bg-[#B34B69]/10"
                                        )}
                                      >
                                        {inner}
                                      </button>
                                    ) : (
                                      <a
                                        href={item.href || "#"}
                                        className={cn(
                                          "group flex items-start",
                                          isCompact
                                            ? "items-center gap-1.5 rounded-[7px] px-2 py-[4px]"
                                            : "space-x-3"
                                        )}
                                      >
                                        {inner}
                                      </a>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    );
  }
);

MegaMenu.displayName = "MegaMenu";

export default MegaMenu;
