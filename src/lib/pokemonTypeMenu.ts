import type { MegaMenuItem } from "@/components/ui/mega-menu";
import { ALL_TYPE_OPTION, TYPE_COLUMNS, TYPE_MAP } from "./pokemonFilters";

export interface BuildTypeMegaMenuOptions {
  activeType: string;
  typeCounts: Record<string, number>;
  onTypeChange?: (nextType: string) => void;
}

export function buildPokemonTypeMegaMenuItem({
  activeType = "all",
  typeCounts = {},
  onTypeChange,
}: BuildTypeMegaMenuOptions): MegaMenuItem {
  const isFiltered = activeType !== "all";
  const currentMeta =
    (TYPE_MAP as Record<string, { id: string; label: string; dot: string }>)[
      activeType
    ] || ALL_TYPE_OPTION;

  return {
    id: 1,
    label: isFiltered ? currentMeta.label : "Type",
    ariaLabel: isFiltered
      ? `Filter by Pokémon type (${currentMeta.label})`
      : "Filter Pokémon by type",
    active: isFiltered,
    headerAction: {
      label: "All",
      meta: typeCounts.all || 576,
      active: !isFiltered,
      onSelect: () => onTypeChange?.("all"),
    },
    subMenus: TYPE_COLUMNS.map((column) => ({
      title: column.id === "core" ? "Core" : "Mystic",
      items: column.types.map((t) => {
        const isActive = activeType === t.id;
        return {
          id: t.id,
          label: t.label,
          meta: typeCounts[t.id] ?? 0,
          active: isActive,
          onSelect: () => onTypeChange?.(isActive ? "all" : t.id),
        };
      }),
    })),
  };
}
