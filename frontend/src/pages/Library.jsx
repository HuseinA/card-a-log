import { useDeferredValue, useLayoutEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Card from "../parts/Card.jsx";
import CollectionDialog from "../parts/CollectionDialog.jsx";
import Deck from "../parts/Deck.jsx";
import Icon from "../parts/Icon.jsx";
import NewDeck from "../parts/NewDeck.jsx";
import Shelf from "../parts/Shelf.jsx";
import { useStore } from "../store.jsx";
import { openDeck, useFilter } from "../useFilter.js";
import { countLabels, filterItems, isSearching, NO_FILTER, plural } from "../words.js";

/** All decks, one open deck with its own labels, or what the search finds in all decks. */
export default function Library() {
  const { items, collections, places } = useStore();
  const { key, pathname } = useLocation();
  const { filter, change } = useFilter();
  const late = useDeferredValue(filter); // typing stays quick with many cards
  const open = openDeck(pathname);
  const inDeck = open > 0 && !isSearching(late);
  const cards = useMemo(() => (inDeck ? items.filter((i) => i.collection_id === open) : []), [items, inDeck, open]);
  const labels = useMemo(() => countLabels(filterItems(cards, { ...late, labels: [], words: "" })), [cards, late]);
  const recycles = cards.some((i) => i.recycle !== "off");
  const collection = collections.find((c) => c.id === open);

  // Come back to the same place after looking at an item
  useLayoutEffect(() => {
    window.scrollTo(0, places.current[key] || 0);
    const remember = () => { places.current[key] = window.scrollY; };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [key, places]);

  if (open && !collection) return <Navigate to="/" replace />;

  const toggleLabel = (name) => change({ labels: filter.labels.includes(name) ? filter.labels.filter((l) => l !== name) : [...filter.labels, name] });
  let body;
  if (inDeck) body = <OpenDeck key={open} collection={collection} cards={cards} filter={late} />;
  else if (isSearching(late)) body = <Found words={late.words} />;
  else body = (
    <>
      <h1 className="unseen">My collection</h1>
      <div className="decks">
        {collections.map((c) => <Deck key={c.id} collection={c} items={items.filter((i) => i.collection_id === c.id)} />)}
        <NewDeck />
      </div>
      {!items.length && <p>{collections.length ? "Nothing here yet. Add your first item." : "Nothing here yet. Start by making a collection."}</p>}
    </>
  );
  return (
    <>
      {(recycles || labels.length > 0) && (
        <div className="tools">
          <div className="chips" role="group" aria-label="Labels">
            {recycles && <button className="chip lab" aria-pressed={filter.recycleOnly} onClick={() => change({ recycleOnly: !filter.recycleOnly, labels: [] })}><Icon name="recycle" />Recycle on</button>}
            {labels.map(([name, count]) => (
              <button key={name} className="chip lab" aria-pressed={filter.labels.includes(name)} onClick={() => toggleLabel(name)}>{name} <small>{count}</small></button>
            ))}
          </div>
        </div>
      )}
      {body}
    </>
  );
}

function OpenDeck({ collection, cards, filter }) {
  const [editing, setEditing] = useState(false);
  const shown = filterItems(cards, filter);
  return (
    <>
      <div className="row deckbar" style={{ "--c": collection.colour }}>
        <h1><i />{collection.name} <small aria-live="polite">{shown.length < cards.length && `${shown.length} of `}{plural(cards.length, "card")}</small></h1>
        <span><button className="link" onClick={() => setEditing(true)}>Edit</button><Link className="link" to="/">All decks</Link></span>
      </div>
      <div className="grid">{shown.map((item) => <Card key={item.id} item={item} from="deck" />)}</div>
      {!cards.length && <p>This deck is empty. <Link className="link" to={`/items/new?collection=${collection.id}`}>Add an item</Link></p>}
      {editing && <CollectionDialog collection={collection} empty={!cards.length} onClose={() => setEditing(false)} />}
    </>
  );
}

function Found({ words }) {
  const { items, collections } = useStore();
  const found = useMemo(() => filterItems(items, { ...NO_FILTER, words }), [items, words]);
  return (
    <>
      <h1 className="unseen">Search</h1>
      <p className="sub found" aria-live="polite">{found.length ? `${plural(found.length, "card")} found in all decks` : "No items match. Try another word."}</p>
      {collections.map((c) => {
        const inside = found.filter((item) => item.collection_id === c.id);
        return inside.length > 0 && <Shelf key={c.id} collection={c} items={inside} />;
      })}
    </>
  );
}
