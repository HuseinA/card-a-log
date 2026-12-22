import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import Card from "../parts/Card.jsx";
import ExpenseSearch from "../parts/ExpenseSearch.jsx";
import ItemFields, { cleanValues } from "../parts/ItemFields.jsx";
import LabelBox from "../parts/LabelBox.jsx";
import PurchaseFields, { EMPTY_PURCHASE } from "../parts/PurchaseFields.jsx";
import { useStore } from "../store.jsx";

export default function AddItem() {
  const { collections, settings, keepItem, attempt, say } = useStore();
  const go = useNavigate();
  const deck = Number(useSearchParams()[0].get("collection"));
  const chosen = collections.find((c) => c.id === deck);
  const [words, setWords] = useState("");
  const [source, setSource] = useState(null); // null, "new", or the expense's name
  const [draft, setDraft] = useState({ name: "", collection_id: (chosen || collections[0])?.id, note: "", values: {}, labels: [] });
  const [purchase, setPurchase] = useState(EMPTY_PURCHASE);
  const [recycle, setRecycle] = useState(false);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => files[0] && URL.createObjectURL(files[0]), [files]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  if (!collections.length) return (
    <><h1>Add an item</h1><p className="sub" style={{ marginBottom: 20 }}>Every item belongs to a collection, such as PC or Shoes.</p><Link className="btn" to="/">Make a collection first</Link></>
  );

  function pick(expense) {
    setDraft({ ...draft, name: expense.item });
    setPurchase({ ...EMPTY_PURCHASE, expense_id: expense.id, buy_date: expense.date, price: expense.price });
    setSource(expense.item);
  }
  function addNew(name) {
    setDraft({ ...draft, name });
    setPurchase(EMPTY_PURCHASE);
    setSource("new");
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    let item = await attempt(() => api.post("/items", { ...draft, values: cleanValues(draft.values), recycle: recycle ? "simple" : "off", purchase }));
    if (!item) return setBusy(false);
    keepItem(item);
    say("Added to your collection");
    if (files.length) {
      const withImages = await attempt(() => api.upload(item.id, files)); // the item is kept even if an image is refused
      if (withImages) keepItem(withImages);
    }
    go(`/items/${item.id}`, { replace: true });
  }

  const example = { ...draft, name: draft.name || words, owned: purchase.quantity || 1, purchase, info: null };
  return (
    <div className="narrow">
      <div className="head"><h1>Add an item</h1></div>
      <div className="form">
        <section className="paper">
          {!source ? (
            <>
              <ExpenseSearch label={settings.expense_search ? "What is it? Search your expenses or type a new name" : "What is it?"} words={words} onWords={setWords} onPick={pick} onNew={addNew} autoFocus />
              {settings.expense_search && <p className="mut" style={{ marginTop: 12 }}>Excluded categories: {settings.hidden_categories.join(", ") || "none"}. <Link to="/settings" style={{ textDecoration: "underline" }}>Change</Link></p>}
            </>
          ) : (
            <form onSubmit={save}>
              <div className="note" style={{ marginTop: 0 }}>
                <span>{source === "new" ? "New item, not from your expenses" : <>Copied from your expenses: <b>{source}</b></>}</span>
                <button type="button" className="link" onClick={() => setSource(null)}>Change</button>
              </div>
              <ItemFields draft={draft} onChange={setDraft} />
              <div className="fld">Labels<LabelBox labels={draft.labels} onChange={(labels) => setDraft({ ...draft, labels })} /></div>
              <PurchaseFields value={purchase} onChange={setPurchase} />
              <label className="fld">Images<input id="images" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple style={{ padding: 11 }} onChange={(e) => setFiles([...e.target.files])} /></label>
              <div className="row fld">
                <span>Recycle<br /><span className="mut" style={{ fontWeight: 500 }}>Track when to replace it</span></span>
                <label className="sw"><input type="checkbox" aria-label="Recycle" checked={recycle} onChange={(e) => setRecycle(e.target.checked)} /><span /></label>
              </div>
              <div className="acts"><button className="btn" disabled={busy}>Add to collection</button><Link className="btn q" to={chosen ? `/collections/${chosen.id}` : "/"}>Cancel</Link></div>
            </form>
          )}
        </section>
        <div className="pre"><Card item={example} still src={preview} /></div>
      </div>
    </div>
  );
}
