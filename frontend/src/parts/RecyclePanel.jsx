import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useStore } from "../store.jsx";
import { useSaved } from "../useSaved.js";
import { plural, rupiah, showDate, showSpan, tone } from "../words.js";
import Dialog from "./Dialog.jsx";
import Icon from "./Icon.jsx";

export default function RecyclePanel({ item, act }) {
  const { info } = item;
  const [open, setOpen] = useState(null); // replace, change, or a history row
  const patch = (body) => act(() => api.patch(`/items/${item.id}`, body));
  const full = item.recycle === "full";
  const turnOn = () => patch({ recycle: item.lifespan_years && !item.lifespan_days ? "full" : "simple" });
  const close = () => setOpen(null);

  return (
    <section className="paper">
      <div className="row">
        <div><h2>Recycle</h2><p className="mut">{info ? "The icon shows on this card" : "Turn on for things you replace when they wear out"}</p></div>
        <label className="sw"><input type="checkbox" aria-label="Recycle" checked={item.recycle !== "off"} onChange={(e) => (e.target.checked ? turnOn() : patch({ recycle: "off" }))} /><span /></label>
      </div>
      {info && (
        <>
          <div className="row" style={{ marginTop: 18, flexWrap: "wrap" }}>
            <div className="seg" role="group" aria-label="Recycle mode">
              {[["simple", "Simple"], ["full", "Full"]].map(([mode, name]) => <button key={mode} aria-pressed={item.recycle === mode} onClick={() => patch({ recycle: mode })}>{name}</button>)}
            </div>
            {full ? <YearsSlider years={item.lifespan_years} onSave={(lifespan_years) => patch({ lifespan_years })} />
              : <DaysInput days={item.lifespan_days} average={info.average_days} onSave={(lifespan_days) => patch({ lifespan_days })} />}
          </div>
          <div style={{ "--k": tone(info) }}>
            {full ? <FullLife info={info} /> : <SimpleLife info={info} />}
            <div className="bar"><i style={{ width: `${Math.min(100, info.percent ?? 0)}%` }} /></div>
            <div className="ends"><span>{full ? "Bought" : "Started"} {showDate(info.since)}</span><span>{info.replace_date && `Replace ${showDate(info.replace_date)}`}</span></div>
            {full && (
              <dl className="kv">
                <div><dt>Price</dt><dd>{rupiah(item.purchase?.price != null ? Math.round(item.purchase.price / item.purchase.quantity) : null)}</dd></div>
                <div><dt>Monthly save</dt><dd>{info.monthly_save == null ? "Needs price and lifespan" : rupiah(info.monthly_save)}</dd></div>
                <div><dt>Saves</dt><dd>{info.saves == null ? "Needs price and lifespan" : <>{rupiah(info.saves)} {info.enough && <span style={{ color: "var(--ok)" }}>Enough</span>}</>}</dd></div>
                {info.changed_on && <div><dt>Date changed</dt><dd>{showDate(info.changed_on)}</dd></div>}
              </dl>
            )}
            {(!full || item.history.length > 1) && <History item={item} onPick={(copy) => setOpen({ copy })} />}
            <div className="acts">
              {info.changed_on ? <button className="btn q" onClick={() => act(() => api.delete(`/items/${item.id}/change`), "Change undone")}>Undo change</button>
                : full ? (
                  <>
                    <button className="btn" onClick={() => setOpen("change")}><Icon name="next" />Change to another item</button>
                    <button className="btn q" onClick={() => setOpen("replace")}>Bought the same again</button>
                  </>
                ) : <button className="btn" onClick={() => setOpen("replace")}><Icon name="recycle" />Replace now</button>}
            </div>
          </div>
        </>
      )}
      {open === "replace" && <Replace item={item} act={act} onClose={close} />}
      {open === "change" && <Change item={item} act={act} onClose={close} />}
      {open?.copy && <Dates item={item} copy={open.copy} act={act} onClose={close} />}
    </section>
  );
}

const Big = ({ number, children }) => <div className="life"><b style={{ color: "var(--k)" }}>{number}</b><span>{children}</span></div>;

function FullLife({ info }) {
  if (info.percent == null) return <Big number="?">Set the lifespan to see the rest</Big>;
  return (
    <Big number={`${info.percent}%`}>
      {info.changed_on ? `used when you changed it on ${showDate(info.changed_on)}`
        : info.days_left < 0 ? `${showSpan(info.time_left)} past the replace date` : `${showSpan(info.time_left)} left`}
    </Big>
  );
}

function SimpleLife({ info }) {
  if (info.days_left == null) return <Big number={info.used_days}>days used. Finish one, or enter the expected days, to see what is left.</Big>;
  const days = Math.abs(info.days_left);
  return <Big number={days}>{days === 1 ? "day" : "days"} {info.days_left < 0 ? "past the expected date" : "left"}</Big>;
}

function YearsSlider({ years, onSave }) {
  const [value, change, saveNow] = useSaved(years, onSave, 400);
  return (
    <label className="sl"><span className="mut">Lifespan</span>
      <input type="range" min="0.5" max={Math.max(10, years || 0)} step="0.5" value={value || 0.5} aria-valuetext={value ? plural(value, "year") : "Not set"}
        onChange={(e) => change(Number(e.target.value))} onPointerUp={saveNow} onBlur={saveNow} />
      <b>{value ? plural(value, "year") : "Not set"}</b>
    </label>
  );
}

function DaysInput({ days, average, onSave }) {
  const [text, setText] = useState(days ?? "");
  useEffect(() => setText(days ?? ""), [days]);
  const save = () => { const next = Math.round(Number(text)) || null; if (next !== days) onSave(next); };
  return (
    <label className="mut">Expected days{" "}
      <input id="lifespan-days" type="number" inputMode="numeric" min="1" value={text} placeholder={average || "?"} onChange={(e) => setText(e.target.value)} onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && save()}
        style={{ width: 92, minHeight: 44, border: "1.5px solid var(--bd)", borderRadius: 10, padding: "0 10px", background: "var(--fld)", color: "var(--pi)", fontWeight: 700 }} />
    </label>
  );
}

function History({ item, onPick }) {
  const { info, history } = item;
  const longest = Math.max(info.life_days || 0, 1, ...history.map((c) => c.days));
  return (
    <>
      <div className="row" style={{ marginTop: 24, flexWrap: "wrap" }}>
        <h2>How long each one lasted</h2>
        <div className="stock">{info.spare ? Array.from({ length: Math.min(info.spare, 8) }, (_, n) => <u key={n} />) : <u className="x" />} {info.spare ? `${info.spare} spare` : "None spare"}</div>
      </div>
      <div className="hist" style={{ gap: 0 }}>
        {history.map((c) => (
          <button key={c.id} className={c.end_date ? "" : "now"} title="Correct the dates" onClick={() => onPick(c)}>
            <span>{showDate(c.start_date)}</span><i style={{ width: `${Math.max(2, (c.days / longest) * 100)}%` }} /><span>{c.days} d</span>
          </button>
        ))}
      </div>
      {info.average_days != null && <p className="mut" style={{ marginTop: 10 }}>Average of finished ones: {info.average_days} days</p>}
    </>
  );
}

const number = (text) => (text === "" ? null : Math.round(Number(text)));

function Replace({ item, act, onClose }) {
  const { settings } = useStore();
  const [on, setOn] = useState(settings.today);
  const [quantity, setQuantity] = useState("1");
  const [price, setPrice] = useState("");
  const { spare, since } = item.info;
  const body = spare ? { on } : { on, purchase: { quantity: number(quantity), price: number(price) } };
  return (
    <Dialog title={`Replace ${item.name}`} text={`The one from ${showDate(since)} moves to the history.`} save="Replace" onClose={onClose}
      onSave={() => act(() => api.post(`/items/${item.id}/replace`, body), `${item.name} replaced`)}>
      <label className="fld">Start using the new one<input id="on" type="date" required value={on} onChange={(e) => setOn(e.target.value)} /></label>
      {spare ? <div className="note"><span>Uses 1 of your {spare} spare</span></div> : (
        <div className="two">
          <label className="fld">How many did you buy<input id="how-many" type="number" min="1" max="500" required value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label>
          <label className="fld">Price for all<input id="new-price" type="number" min="0" placeholder="Optional" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        </div>
      )}
    </Dialog>
  );
}

function Change({ item, act, onClose }) {
  const { items, settings, load } = useStore();
  const [on, setOn] = useState(settings.today);
  const [to, setTo] = useState("");
  const [name, setName] = useState("");
  const taken = new Set([...(item.chain || []).map((s) => s.id), ...items.map((i) => i.info?.changed_to_id), item.id]);
  const choices = items.filter((i) => !taken.has(i.id))
    .sort((a, b) => (b.collection_id === item.collection_id) - (a.collection_id === item.collection_id) || a.name.localeCompare(b.name));

  async function save() {
    const next = await act(() => api.post(`/items/${item.id}/change`, to ? { on, to_id: Number(to) } : { on, new_name: name }), "Changed");
    if (next && !to) load(); // the new item has to appear in the library
    return next;
  }
  return (
    <Dialog title={`Change ${item.name}`} text="It stays in your library, marked as changed." save="Change" onClose={onClose} onSave={save}>
      <label className="fld">Changed to
        <select id="to" value={to} onChange={(e) => setTo(e.target.value)}><option value="">A new item</option>{choices.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
      </label>
      {!to && <label className="fld">Name of the new item<input id="new-name" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} /></label>}
      <label className="fld">Date changed<input id="on" type="date" required value={on} onChange={(e) => setOn(e.target.value)} /></label>
    </Dialog>
  );
}

function Dates({ item, copy, act, onClose }) {
  const [start, setStart] = useState(copy.start_date || "");
  const [end, setEnd] = useState(copy.end_date || "");
  return (
    <Dialog title="Correct the dates" text="No end date: in use. No dates at all: a spare again." onClose={onClose}
      onSave={() => act(() => api.patch(`/copies/${copy.id}`, { start_date: start || null, end_date: end || null }), "Dates saved")}>
      <div className="two">
        <label className="fld">Started<input id="start" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="fld">Ended<input id="end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
    </Dialog>
  );
}
