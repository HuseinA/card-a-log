import { useStore } from "../store.jsx";

/** The parts that adding and editing an item share. */
export default function ItemFields({ draft, onChange }) {
  const { collections } = useStore();
  const fields = collections.find((c) => c.id === draft.collection_id)?.fields || [];
  const set = (part) => onChange({ ...draft, ...part });
  return (
    <>
      <label className="fld">Name<input id="name" required maxLength={200} value={draft.name} onChange={(e) => set({ name: e.target.value })} /></label>
      <label className="fld">Collection
        <select id="collection" value={draft.collection_id} onChange={(e) => set({ collection_id: Number(e.target.value) })}>
          {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {fields.length > 0 && (
        <div className="two">
          {fields.map((f) => (
            <label className="fld" key={f}>{f}<input maxLength={500} value={draft.values[f] || ""} onChange={(e) => set({ values: { ...draft.values, [f]: e.target.value } })} /></label>
          ))}
        </div>
      )}
      <label className="fld">Note<textarea id="note" maxLength={5000} value={draft.note} onChange={(e) => set({ note: e.target.value })} /></label>
    </>
  );
}

/** Leave empty fields out, but keep values that belong to another collection's fields. */
export const cleanValues = (values) => Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim()));
