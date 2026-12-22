import { useLayoutEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useStore } from "../store.jsx";
import { openDeck, useFilter } from "../useFilter.js";
import { isSearching } from "../words.js";
import Deck from "./Deck.jsx";
import Icon from "./Icon.jsx";
import NewDeck from "./NewDeck.jsx";

const TABS = [["/", "library", "Library"], ["/recycle", "recycle", "Recycle"], ["/settings", "settings", "Settings"]];

/** The part that stays still while the page scrolls: search, menu, and small decks once one is open. */
export default function Header() {
  const { pathname } = useLocation();
  const { filter, change } = useFilter();
  const open = openDeck(pathname);
  const form = /^\/items\/(new|\d+\/edit)$/.test(pathname); // searching here would lose what was typed in
  return (
    <div className="stay">
      <header>
        <div className="wrap">
          <NavLink className="logo" to="/"><img src="/icon.svg" alt="" width="34" height="34" />card</NavLink>
          {!form && (
            <>
              <div className="find"><Icon name="search" /><input id="search" type="search" placeholder="Search all decks" aria-label="Search all decks" value={filter.words} onChange={(e) => change({ words: e.target.value })} /></div>
              <Link className="btn" id="add-item" to={open ? `/items/new?collection=${open}` : "/items/new"} aria-label="Add item"><Icon name="add" /><span>Add item</span></Link>
            </>
          )}
          <nav aria-label="Main">
            {TABS.map(([to, icon, name]) => (
              <NavLink key={to} to={to} end className={({ isActive }) => (isActive || (to === "/" && /^\/(items|collections)/.test(pathname)) ? "on" : "")}><Icon name={icon} /><span>{name}</span></NavLink>
            ))}
          </nav>
        </div>
      </header>
      {(open > 0 || (open === 0 && isSearching(filter))) && <Strip open={isSearching(filter) ? 0 : open} />}
    </div>
  );
}

function Strip({ open }) {
  const { collections, items } = useStore();
  const row = useRef(null);
  // Keep the open deck in view when there are more decks than fit
  useLayoutEffect(() => {
    const deck = row.current.querySelector("[aria-current]");
    if (!deck) return;
    const a = deck.getBoundingClientRect(), b = row.current.getBoundingClientRect();
    if (a.left < b.left + 20) row.current.scrollLeft += a.left - b.left - 60;
    else if (a.right > b.right - 20) row.current.scrollLeft += a.right - b.right + 60;
  }, [open]);
  return (
    <div className="wrap strip" ref={row} role="group" aria-label="Decks">
      {collections.map((c) => <Deck key={c.id} small collection={c} items={items.filter((i) => i.collection_id === c.id)} open={c.id === open} />)}
      <NewDeck small />
    </div>
  );
}
