import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import Dialog from "../parts/Dialog.jsx";
import ItemFields, { cleanValues } from "../parts/ItemFields.jsx";
import PurchaseFields, { EMPTY_PURCHASE } from "../parts/PurchaseFields.jsx";
import { useStore } from "../store.jsx";

export default function EditItem() {
  const { id } = useParams();
  const { items } = useStore();
  const [item] = useState(() => items.find((i) => i.id === Number(id))); // stays while leaving after a delete
  return item ? <Form item={item} /> : <Navigate to="/" replace />;
}

function Form({ item }) {
  const { keepItem, setItems, attempt } = useStore();
  const go = useNavigate();
  const [draft, setDraft] = useState({ name: item.name, collection_id: item.collection_id, note: item.note, values: item.values });
  const before = Object.fromEntries(Object.keys(EMPTY_PURCHASE).map((k) => [k, item.purchase?.[k] ?? EMPTY_PURCHASE[k]]));
  const [purchase, setPurchase] = useState(before);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    const saved = await attempt(async () => {
      // The purchase first: it can be refused, for example when a copy is already used
      if (JSON.stringify(purchase) !== JSON.stringify(before)) await api.put(`/items/${item.id}/purchase`, purchase);
      return api.patch(`/items/${item.id}`, { ...draft, values: cleanValues(draft.values) });
    }, "Saved");
    setBusy(false);
    if (saved) {
      keepItem(saved);
      go(`/items/${item.id}`, { replace: true });
    }
  }

  async function remove() {
    const gone = await attempt(() => api.delete(`/items/${item.id}`), `${item.name} deleted`);
    if (gone) {
      go(`/collections/${item.collection_id}`, { replace: true });
      setItems((all) => all.filter((i) => i.id !== item.id));
    }
    return gone;
  }

  return (
    <div className="narrow small">
      <div className="head"><h1>Edit item</h1></div>
      <form className="paper" onSubmit={save}>
        <ItemFields draft={draft} onChange={setDraft} />
        <h2 style={{ marginTop: 28 }}>Last purchase</h2>
        <PurchaseFields value={purchase} onChange={setPurchase} />
        <div className="acts">
          <button className="btn" disabled={busy}>Save</button>
          <Link className="btn q" to={`/items/${item.id}`}>Cancel</Link>
          <button type="button" className="btn q danger" style={{ marginLeft: "auto" }} onClick={() => setAsking(true)}>Delete item</button>
        </div>
      </form>
      {asking && <Dialog title={`Delete ${item.name}?`} text="Its images and history are deleted too. This can't be undone. Your expenses aren't touched." save="Delete" danger onSave={remove} onClose={() => setAsking(false)} />}
    </div>
  );
}
