import { createContext, useContext } from "react";
import { STRINGS, type Lang, type Strings } from "./strings";

// The language lives in the URL: English at "/…", Portuguese at "/pt/…".
export const LanguageContext = createContext<Lang>("en");

export const useLang = () => useContext(LanguageContext);
export const useStrings = (): Strings => STRINGS[useLang()];

/** Turns a path without a language prefix ("/projects") into one for `lang`. */
export const localePath = (lang: Lang, path: string) => {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (lang === "en") return clean;
  return clean === "/" ? "/pt" : `/pt${clean}`;
};

/** The same page in the other language: "/pt/x" ↔ "/x". */
export const switchLanguagePath = (pathname: string, to: Lang) => {
  const bare = pathname === "/pt" ? "/" : pathname.startsWith("/pt/") ? pathname.slice(3) : pathname;
  return localePath(to, bare);
};

/** "29 nov 2026" / "29 nov 2026": day, lowercase short month, year (DESIGN.md › How we write). */
export const formatDate = (iso: string | null, strings: Strings) => {
  if (!iso) return "";
  const date = new Date(iso);
  const day = String(date.getDate()).padStart(2, "0");
  return `${day} ${strings.months[date.getMonth()]} ${date.getFullYear()}`;
};
