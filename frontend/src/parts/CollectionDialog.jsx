import { useState } from "react";
import { api } from "../api.js";
import { useStore } from "../store.jsx";
import Dialog from "./Dialog.jsx";

/** empty: nothing is in the collection, so it can be deleted. */
export default function CollectionDialog({ collection, empty, onClose }) {
  const { setCollections, attempt } = useStore();
  const [name, setName] = useState(collection.name);
  const [colour, setColour] = useState(collection.colour);
  const [fields, setFields] = useState(collection.fields.join(", "));

  async function save() {
    const list = [...new Set(fields.split(",").map((f) => f.trim()).filter(Boolean))];
    const body = { name, fields: list, ...(colour && { colour }) };
    const saved = await attempt(() => (collection.id ? api.patch(`/collections/${collection.id}`, body) : api.post("/collections", body)), "Saved");
    if (saved) setCollections((all) => (collection.id ? all.map((c) => (c.id === saved.id ? saved : c)) : [...all, saved]));
    return saved;
  }
  async function remove() {
    if (await attempt(() => api.delete(`/collections/${collection.id}`), "Collection deleted")) {
      setCollections((all) => all.filter((c) => c.id !== collection.id));
      onClose();
    }
  }
  return (
    <Dialog title={collection.id ? "Edit collection" : "New collection"} onSave={save} onClose={onClose}>
      <label className="fld">Name<input id="collection-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="fld">Fields, separated by commas<input id="collection-fields" placeholder="Set, Number, Rarity" value={fields} onChange={(e) => setFields(e.target.value)} /></label>
      {collection.id && <label className="fld">Card colour<input type="color" style={{ padding: 5, width: 70 }} value={colour} onChange={(e) => setColour(e.target.value)} /></label>}
      {collection.id && empty && <button type="button" className="edit danger" style={{ marginTop: 14 }} onClick={remove}>Delete this collection</button>}
    </Dialog>
  );
}
