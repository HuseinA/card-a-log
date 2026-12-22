import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useStore } from "../store.jsx";
import Card from "./Card.jsx";
import Icon from "./Icon.jsx";

/** One collection in one row. When the cards don't fit, the row slides sideways. */
export default function Shelf({ collection, items }) {
  const { places } = useStore();
  const place = `${useLocation().key} ${collection.id}`;
  const row = useRef(null);
  const [more, setMore] = useState({ before: false, after: false });

  function look() {
    if (!row.current) return; // still sliding while the page changes
    places.current[place] = row.current.scrollLeft;
    const { scrollLeft, clientWidth, scrollWidth } = row.current;
    const next = { before: scrollLeft > 4, after: scrollLeft + clientWidth < scrollWidth - 4 };
    setMore((now) => (now.before === next.before && now.after === next.after ? now : next));
  }
  // Come back to the same place after looking at an item
  useLayoutEffect(() => {
    row.current.scrollLeft = places.current[place] || 0;
  }, [place, places]);
  useEffect(() => {
    look();
    const watch = new ResizeObserver(look);
    watch.observe(row.current);
    return () => watch.disconnect();
  }, [items.length]);

  const slide = (way) => row.current.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="shelf" style={{ "--c": collection.colour }} aria-label={collection.name}>
      <div className="row">
        <h2><i />{collection.name} <small>{items.length}</small></h2>
        {(more.before || more.after) && (
          <span>
            <button className="slide" aria-label="Slide back" disabled={!more.before} onClick={() => slide(-1)}><Icon name="back" /></button>
            <button className="slide" aria-label="Slide forward" disabled={!more.after} onClick={() => slide(1)}><Icon name="forward" /></button>
          </span>
        )}
      </div>
      <div className="cards" ref={row} onScroll={look}>
        {items.map((item) => <Card key={item.id} item={item} from="search" />)}
      </div>
    </section>
  );
}
