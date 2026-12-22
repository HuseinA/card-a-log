import { Link } from "react-router-dom";
import { countDue, plural } from "../words.js";
import Card from "./Card.jsx";

const layers = (n) => (n < 2 ? 1 : n < 4 ? 2 : n < 8 ? 3 : n < 16 ? 4 : 5);

/** A collection as a pile of its newest cards. small: for the list that stays at the top. */
export default function Deck({ collection, items, small = false, open = false }) {
  const { late, soon } = countDue(items);
  const due = [late && `${late} overdue`, soon && `${soon} due soon`].filter(Boolean);
  const top = items.slice(0, small ? Math.min(3, layers(items.length)) : layers(items.length)).reverse();
  return (
    <Link
      className="deck" data-deck={collection.id} to={open ? "/" : `/collections/${collection.id}`}
      aria-label={[collection.name, plural(items.length, "card"), ...due].join(", ")} aria-current={open || undefined} title={small && due.length ? due.join(", ") : undefined}
    >
      <span className="pile">
        {top.map((item) => <Card key={item.id} item={item} still bare={small} />)}
        {!items.length && <span className="nothing">{small ? "" : "Empty"}</span>}
      </span>
      <span className="under">
        <b>{collection.name}</b>
        <span>{plural(items.length, "card")}</span>
        {small ? due.length > 0 && <i className={late ? "dot late" : "dot"} /> : due.map((text) => <span key={text} className="due"><i className={text.endsWith("overdue") ? "dot late" : "dot"} />{text}</span>)}
      </span>
    </Link>
  );
}
