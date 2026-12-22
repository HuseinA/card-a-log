import { useState } from "react";
import { Link } from "react-router-dom";
import Picture from "../parts/Picture.jsx";
import { useStore } from "../store.jsx";
import { mainImage, plural, rupiah, showDate, timeLeft, tone } from "../words.js";

const soonest = (a, b) => (a.info.days_left ?? 1e9) - (b.info.days_left ?? 1e9);

export default function Recycle() {
  const { items } = useStore();
  const on = items.filter((i) => i.info).sort(soonest);
  const simple = on.filter((i) => i.info.mode === "simple");
  const full = on.filter((i) => i.info.mode === "full");
  const [mode, setMode] = useState(simple.length ? "simple" : "full");
  const [showChanged, setShowChanged] = useState(false);
  const due = on.filter((i) => !i.info.changed_on && i.info.days_left != null && i.info.days_left <= 7).length;

  return (
    <>
      <div className="head"><div><h1>Recycle</h1><p className="sub">{due ? `${plural(due, "item")} to replace now or within a week` : "Nothing to replace this week"}</p></div></div>
      <div className="chips" style={{ marginBottom: 16 }}>
        <button className="chip" aria-pressed={mode === "simple"} onClick={() => setMode("simple")}>Simple</button>
        <button className="chip" aria-pressed={mode === "full"} onClick={() => setMode("full")}>Full</button>
        {mode === "full" && <button className="chip" aria-pressed={showChanged} onClick={() => setShowChanged(!showChanged)}>Show changed items</button>}
      </div>
      <section className="paper">
        {mode === "simple" ? <Simple items={simple} /> : <Full items={full.filter((i) => showChanged || !i.info.changed_on)} all={items} />}
      </section>
    </>
  );
}

const Empty = () => <p>Turn on recycle on an item to see it here.</p>;

function Simple({ items }) {
  const { collectionOf } = useStore();
  if (!items.length) return <Empty />;
  return <div className="lis">{items.map((item) => (
    <Link key={item.id} className="li" to={`/items/${item.id}`} style={{ "--c": collectionOf(item).colour, "--k": tone(item.info) }}>
      <div className="mini"><Picture image={mainImage(item)} /></div>
      <div><b>{item.name}</b><br /><small>{item.info.spare ? `${item.info.spare} spare` : "None spare"}</small></div>
      <div className="bw"><div className="bar"><i style={{ width: `${Math.min(100, item.info.percent || 0)}%` }} /></div></div>
      <b style={{ color: "var(--k)", textAlign: "right" }}>{timeLeft(item.info)}</b>
    </Link>
  ))}</div>;
}

function Full({ items, all }) {
  const { collectionOf } = useStore();
  if (!items.length) return <Empty />;
  const monthly = items.reduce((sum, { info }) => sum + (info.changed_on || info.enough ? 0 : info.monthly_save || 0), 0);
  const nameOf = (id) => all.find((i) => i.id === id)?.name || "Deleted item";
  return (
    <>
      <div style={{ marginBottom: 20 }}><div className="mut">Save each month, for items not saved up yet</div><b id="monthly" style={{ fontSize: 30, letterSpacing: "-.02em" }}>{rupiah(monthly)}</b></div>
      <table className="ft">
        <thead><tr><th>Name</th><th>Bought</th><th>Time left</th><th>Used</th><th className="r">Price</th><th>Replace date</th><th>Changed to</th><th className="r">Monthly save</th><th className="r">Saves</th></tr></thead>
        <tbody>
          {items.map((item) => {
            const { info, purchase } = item;
            return (
              <tr key={item.id} className={info.changed_on ? "chd" : ""}>
                <td><Link to={`/items/${item.id}`} style={{ "--c": collectionOf(item).colour }}><span className="mini"><Picture image={mainImage(item)} /></span>{item.name}</Link></td>
                <td data-l="Bought" className="nw">{showDate(purchase?.buy_date)}</td>
                <td data-l="Time left" className="nw"><b style={{ color: tone(info) }}>{timeLeft(info)}</b></td>
                <td data-l="Used"><span className="pc" style={{ "--k": tone(info) }}><span className="bar"><i style={{ width: `${Math.min(100, info.percent || 0)}%` }} /></span>{info.percent == null ? "?" : `${info.percent}%`}</span></td>
                <td data-l="Price" className="r nw">{rupiah(purchase?.price != null ? Math.round(purchase.price / purchase.quantity) : null)}</td>
                <td data-l="Replace date" className="nw">{info.replace_date ? showDate(info.replace_date) : "Not set"}</td>
                <td data-l="Changed to">{info.changed_on ? <>{nameOf(info.changed_to_id)}<br /><span className="mut nw">{showDate(info.changed_on)}</span></> : "Not changed"}</td>
                <td data-l="Monthly save" className="r nw">{info.monthly_save == null ? "Not set" : rupiah(info.monthly_save)}</td>
                <td data-l="Saves" className="r nw">{info.saves == null ? "Not set" : rupiah(info.saves)}{info.enough && <><br /><span className="mut" style={{ color: "var(--ok)", fontWeight: 700 }}>Enough</span></>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
