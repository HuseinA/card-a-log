import { useDeferredValue, useLayoutEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import Card from "../parts/Card.jsx";
import Icon from "../parts/Icon.jsx";
import { useStore } from "../store.jsx";
import { countLabels, filterItems, plural } from "../words.js";

export default function Library() {
  const { items, collections, filter, setFilter, clearFilter, libraryScroll } = useStore();
  const words = useDeferredValue(filter.words);
  const shown = useMemo(() => filterItems(items, { ...filter, words }), [items, filter, words]);
  const labels = useMemo(() => countLabels(filterItems(items, { ...filter, labels: [], words: "" })), [items, filter]);

  // Come back to the same place after looking at an item
  useLayoutEffect(() => {
    window.scrollTo(0, libraryScroll.current);
    const remember = () => { libraryScroll.current = window.scrollY; };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [libraryScroll]);

  const toggleLabel = (name) =>
    setFilter({ ...filter, labels: filter.labels.includes(name) ? filter.labels.filter((l) => l !== name) : [...filter.labels, name] });

  return (
    <>
      <h1>My collection</h1>
      <p className="sub" aria-live="polite">
        {shown.length === items.length ? `${plural(items.length, "item")} in ${plural(collections.length, "collection")}` : `${shown.length} of ${plural(items.length, "item")}`}
      </p>
      <div className="top">
        <div className="find"><Icon name="search" /><input id="search" type="search" placeholder="Search items" aria-label="Search items" value={filter.words} onChange={(e) => setFilter({ ...filter, words: e.target.value })} /></div>
        <Link className="btn" to="/items/new" aria-label="Add item"><Icon name="add" /><span>Add item</span></Link>
      </div>
      <div className="tools">
        <div className="chips" role="group" aria-label="Collections">
          <button className="chip" aria-pressed={!filter.collection && !filter.recycleOnly} onClick={() => clearFilter({ words: filter.words })}>All</button>
          {collections.map((c) => (
            <button key={c.id} className="chip" style={{ "--c": c.colour }} aria-pressed={filter.collection === c.id} onClick={() => setFilter({ ...filter, collection: c.id, labels: [] })}><i />{c.name}</button>
          ))}
          <button className="chip" aria-pressed={filter.recycleOnly} onClick={() => setFilter({ ...filter, recycleOnly: !filter.recycleOnly, labels: [] })}><Icon name="recycle" />Recycle on</button>
        </div>
        {labels.length > 0 && (
          <div className="chips" role="group" aria-label="Labels">
            {labels.map(([name, count]) => (
              <button key={name} className="chip lab" aria-pressed={filter.labels.includes(name)} onClick={() => toggleLabel(name)}>{name} <small>{count}</small></button>
            ))}
          </div>
        )}
      </div>
      {shown.length > 0 && <div className="grid">{shown.map((item) => <Card key={item.id} item={item} />)}</div>}
      {!shown.length && <p>{items.length ? "No items match. Try another label or search." : collections.length ? "Nothing here yet. Add your first item." : "Nothing here yet. Start by making a collection."}</p>}
    </>
  );
}
