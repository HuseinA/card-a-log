import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import Dialog from "../parts/Dialog.jsx";
import Icon from "../parts/Icon.jsx";
import Picture from "../parts/Picture.jsx";
import { useStore } from "../store.jsx";
import { mainImage } from "../words.js";

export default function Collections() {
  const { collections, items, clearFilter, libraryScroll } = useStore();
  const [editing, setEditing] = useState(null);
  const go = useNavigate();
  const open = (c) => { clearFilter({ collection: c.id }); libraryScroll.current = 0; go("/"); };

  return (
    <>
      <div className="head"><div><h1>Collections</h1><p className="sub">Each collection has its own fields</p></div></div>
      <div className="cols">
        {collections.map((c) => {
          const inside = items.filter((i) => i.collection_id === c.id);
          return (
            <div key={c.id} className="cl" style={{ "--c": c.colour }}>
              <button onClick={() => open(c)} aria-label={`Open ${c.name}`}><div className="fan">{inside.slice(0, 3).map((i) => <div key={i.id}><Picture image={mainImage(i)} /></div>)}</div></button>
              <div className="row"><h2 style={{ fontSize: 21 }}>{c.name}</h2><b>{inside.length}</b></div>
              <div>{c.fields.map((f) => <span key={f} className="tag">{f}</span>)}</div>
              <div><button className="tag" style={{ minHeight: 40, padding: "0 14px" }} onClick={() => setEditing(c)}>Edit</button></div>
            </div>
          );
        })}
        <button className="empty" style={{ aspectRatio: "auto", minHeight: 220, borderRadius: 18 }} onClick={() => setEditing({ name: "", colour: null, fields: [] })}><Icon name="add" />New collection</button>
      </div>
      {editing && <Edit collection={editing} empty={!items.some((i) => i.collection_id === editing.id)} onClose={() => setEditing(null)} />}
    </>
  );
}

function Edit({ collection, empty, onClose }) {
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
