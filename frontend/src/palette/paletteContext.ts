import { createContext, useContext } from "react";

export type PaletteControls = {
  isOpen: boolean;
  /** Opens the palette; focus returns to `from` (or the active element) on close. */
  open: (from?: HTMLElement) => void;
  close: () => void;
  /** "⌘K" on Apple platforms, "Ctrl K" elsewhere. */
  shortcutLabel: string;
};

export const PaletteContext = createContext<PaletteControls>({
  isOpen: false,
  open: () => {},
  close: () => {},
  shortcutLabel: "⌘K",
});

export const usePalette = () => useContext(PaletteContext);
