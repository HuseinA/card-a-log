import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useStore } from "./store.jsx";
import { NO_FILTER } from "./words.js";

/** The open deck: its collection id, 0 when all decks show, undefined on other pages. */
export function openDeck(pathname) {
  if (pathname === "/") return 0;
  const found = pathname.match(/^\/collections\/(\d+)$/);
  return found ? Number(found[1]) : undefined;
}

/**
 * The search and labels. They belong to one visit of a page (filter.at): Back brings them back,
 * and opening another deck starts without them.
 */
export function useFilter() {
  const { filter, setFilter } = useStore();
  const { key, pathname } = useLocation();
  const go = useNavigate();
  const inLibrary = openDeck(pathname) !== undefined;
  const moving = filter.at === "next"; // typed on another page, on the way to the library

  useEffect(() => {
    // Takes the newest words: a letter may have been typed since this page was drawn
    if (moving && inLibrary) setFilter((newest) => (newest.at === "next" ? { ...newest, at: key } : newest));
  }, [moving, inLibrary, key, setFilter]);

  const now = moving || filter.at === key ? filter : NO_FILTER;
  function change(part) {
    setFilter({ ...now, ...part, at: inLibrary ? key : "next" });
    if (inLibrary) window.scrollTo(0, 0);
    else if (!moving) go("/");
  }
  return { filter: now, change };
}
