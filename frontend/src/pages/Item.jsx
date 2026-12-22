import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import Card from "../parts/Card.jsx";
import Dialog from "../parts/Dialog.jsx";
import ExpenseSearch from "../parts/ExpenseSearch.jsx";
import Icon from "../parts/Icon.jsx";
import LabelBox from "../parts/LabelBox.jsx";
import PhotoEditor from "../parts/PhotoEditor.jsx";
import Picture from "../parts/Picture.jsx";
import PurchaseFields, { EMPTY_PURCHASE } from "../parts/PurchaseFields.jsx";
import RecyclePanel from "../parts/RecyclePanel.jsx";
import { useStore } from "../store.jsx";
import { useSaved } from "../useSaved.js";
import { plural, rupiah, showDate, showSpan } from "../words.js";

const Fact = ({ name, children }) => <div><dt>{name}</dt><dd>{children}</dd></div>;

export default function Item() {
  const id = Number(useParams().id);
  const fromLibrary = useLocation().state?.from;
  const go = useNavigate();
  const { items, keepItem, attempt, collectionOf } = useStore();
  const [item, setItem] = useState(() => items.find((i) => i.id === id)); // shown at once, then with its chain
  const [missing, setMissing] = useState(false);
  const [picked, setPicked] = useState(null);
  const [buying, setBuying] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [adjusting, setAdjusting] = useState(false);

  const show = useCallback((next) => { setItem(next); keepItem(next); }, [keepItem]);
  useEffect(() => {
    attempt(() => api.get(`/items/${id}`)).then((found) => (found ? show(found) : setMissing(true)));
  }, [id, attempt, show]);

  /** Send a change, then show the item the server answers with. */
  const act = async (work, done) => {
    const next = await attempt(work, done);
    if (next) show(next);
    return next;
  };

  // From the library, go back to the same place and search. Otherwise open the item's deck.
  const back = (
    <Link className="back" to={item ? `/collections/${item.collection_id}` : "/"} onClick={(e) => { if (fromLibrary && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); go(-1); } }}>
      <Icon name="back" />{fromLibrary === "search" ? "Search" : item ? collectionOf(item).name : "Library"}
    </Link>
  );
  if (!item) return <>{back}{missing ? <h1>This item doesn't exist</h1> : <p className="wait">Loading</p>}</>;

  const collection = collectionOf(item);
  const { purchase, images } = item;
  const image = images.find((i) => i.id === picked) || images.find((i) => i.is_main);
  const extra = Object.keys(item.values).filter((k) => !collection.fields.includes(k));

  async function addImages(event) {
    const files = [...event.target.files];
    event.target.value = "";
    const next = files.length && (await act(() => api.upload(id, files), files.length > 1 ? "Images added" : "Image added"));
    if (next) setPicked(next.images.at(-files.length).id);
  }

  return (
    <>
      {back}
      <div className="item">
        {adjusting && image ? (
          <PhotoEditor key={image.id} item={item} image={image} onClose={() => setAdjusting(false)}
            onSave={(crop) => act(() => api.patch(`/images/${image.id}`, crop), "Photo position saved")} />
        ) : (
          <div>
            <Card item={item} big image={image} onClick={image && (() => setViewing(true))} />
            <div className="ths">
              {images.map((i, n) => (
                <button key={i.id} className={`th ${i === image ? "on" : ""}`} aria-label={`Image ${n + 1}${i.is_main ? ", main image" : ""}`} onClick={() => setPicked(i.id)}><Picture image={i} /></button>
              ))}
              <label className="th" title="Add images"><Icon name="image" /><input type="file" aria-label="Add images" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={addImages} /></label>
            </div>
            <div className="imgbar">
              {!image ? "No images yet" : (
                <span>
                  <button className="link" onClick={() => setViewing(true)}>View full photo</button>
                  <button className="link" onClick={() => setAdjusting(true)}>Adjust photo</button>
                </span>
              )}
              {image && (
                <span>
                  {image.is_main ? "Main image" : <button className="link" onClick={() => act(() => api.patch(`/images/${image.id}`, { is_main: true }), "Main image changed")}>Make this the main image</button>}
                  <button className="link" onClick={() => window.confirm("Delete this image?") && act(() => api.delete(`/images/${image.id}`), "Image deleted")}>Delete</button>
                </span>
              )}
            </div>
          </div>
        )}
        <div>
          <h1 style={{ marginBottom: 6 }}>{item.name}</h1>
          <p className="sub" style={{ marginBottom: 20 }}>{collection.name}</p>
          <section className="paper">
            <div className="row"><h2>Details</h2><Link className="edit" to={`/items/${id}/edit`} style={{ display: "flex", alignItems: "center" }}>Edit</Link></div>
            <dl className="kv">
              {[...collection.fields, ...extra].map((f) => <Fact key={f} name={f}>{item.values[f] || "Not set"}</Fact>)}
              <Fact name="Bought">{showDate(purchase?.buy_date)}</Fact>
              <Fact name="Price">{rupiah(purchase?.price)}{purchase?.quantity > 1 && purchase.price != null && ` for ${purchase.quantity}`}</Fact>
              {!item.info && item.owned > 1 && <Fact name="Copies owned">{item.owned}</Fact>}
              {purchase?.warranty_until && (
                <Fact name="Warranty">{purchase.warranty_days_left < 0 ? <span className="late">Ended {showDate(purchase.warranty_until)}</span> : `${plural(purchase.warranty_days_left, "day")} left`}</Fact>
              )}
            </dl>
            {item.note && <p className="note pre">{item.note}</p>}
            <div className="row" style={{ marginTop: 14, flexWrap: "wrap" }}>
              <p className="mut">{purchase?.expense_id ? "Date and price copied from your expenses" : "Typed by hand"}</p>
              <span>
                {purchase?.expense_id && <button className="edit" onClick={() => act(() => api.post(`/items/${id}/purchase/copy-again`), "Copied again from your expenses")}>Copy again</button>}
                <button className="edit" onClick={() => setBuying(true)}>Bought more</button>
              </span>
            </div>
            <h2 style={{ marginTop: 20 }}>Labels</h2>
            <Labels labels={item.labels} onSave={(labels) => act(() => api.patch(`/items/${id}`, { labels }))} />
          </section>
          <RecyclePanel item={item} act={act} />
          {item.chain?.length > 1 && <Chain steps={item.chain} current={id} />}
        </div>
      </div>
      {viewing && image && <Viewer image={image} name={item.name} onClose={() => setViewing(false)} />}
      {buying && <BuyMore item={item} act={act} onClose={() => setBuying(false)} />}
    </>
  );
}

/** The photo on its own, without the frame or text. Click anywhere or press Escape to close. */
function Viewer({ image, name, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="view" aria-label={`Photo of ${name}`} onClick={onClose} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <img src={`/api/images/${image.id}/full`} alt={image.caption || name} />
      <button className="btn">Close</button>
    </dialog>
  );
}

function Labels({ labels, onSave }) {
  const [shown, change] = useSaved(labels, onSave);
  return <LabelBox labels={shown} onChange={change} />;
}

function Chain({ steps, current }) {
  const { collectionOf } = useStore();
  return (
    <section className="paper">
      <h2>Changed over time</h2>
      <div className="chain">
        {steps.flatMap((s, n) => [
          n > 0 && <Icon key={`to-${s.id}`} name="next" />,
          <Link key={s.id} to={`/items/${s.id}`} className={s.id === current ? "me" : ""} style={{ "--c": collectionOf(s).colour }}>
            <div className="mini"><Picture image={s.image} /></div><b>{s.name}</b>
            <span>{s.used ? `${s.ended ? "Used" : "In use for"} ${showSpan(s.used[0] ? [s.used[0], 0] : s.used)}` : "No buy date"}</span>
          </Link>,
        ])}
      </div>
    </section>
  );
}

function BuyMore({ item, act, onClose }) {
  const { settings } = useStore();
  const [words, setWords] = useState("");
  const [purchase, setPurchase] = useState({ ...EMPTY_PURCHASE, buy_date: settings.today });
  return (
    <Dialog title={`Bought more of ${item.name}`} save="Add" onClose={onClose} onSave={() => act(() => api.post(`/items/${item.id}/purchases`, purchase), "Purchase added")}>
      {settings.expense_search && !purchase.expense_id && words !== null && (
        <ExpenseSearch label="Find it in your expenses (optional)" words={words} onWords={setWords}
          onPick={(e) => { setPurchase({ ...purchase, expense_id: e.id, buy_date: e.date, price: e.price }); setWords(null); }} />
      )}
      <PurchaseFields value={purchase} onChange={setPurchase} />
    </Dialog>
  );
}
