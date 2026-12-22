import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useStore } from "../store.jsx";
import { rupiah, showDate } from "../words.js";

/** Finds an expense to copy from. onNew is for a name that isn't in the expenses. */
export default function ExpenseSearch({ words, onWords, onPick, onNew, label, autoFocus = false }) {
  const { attempt } = useStore();
  const [found, setFound] = useState(null);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      const answer = await attempt(() => api.get(`/expenses?q=${encodeURIComponent(words)}`));
      if (current && answer) setFound(answer);
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [words, attempt]);

  const name = words.trim();
  const list = found?.expenses || [];
  return (
    <>
      <label className="fld">{label}
        <input id="expense-search" value={words} autoFocus={autoFocus} autoComplete="off" maxLength={200} onChange={(e) => onWords(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (onNew && name && !list.length) onNew(name); } }} />
      </label>
      {(list.length > 0 || (onNew && name)) && (
        <div className="res">
          {list.map((e) => (
            <button type="button" key={e.id} onClick={() => onPick(e)}>
              <b>{e.item}</b><span>{rupiah(e.price)}</span>
              <span className="mut">{showDate(e.date)}, {e.category}</span><span className="mut">{e.already_added && "Already added"}</span>
            </button>
          ))}
          {onNew && name && <button type="button" className="new" onClick={() => onNew(name)}>+ Add "{name}" as new</button>}
        </div>
      )}
      {found && !found.available && <p className="mut" style={{ marginTop: 10 }}>{found.reason}. You can still add items by hand.</p>}
    </>
  );
}
