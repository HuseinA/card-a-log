import { useRef } from "react";
import { Link } from "react-router-dom";
import { contrast } from "../colour.js";
import { useStore } from "../store.jsx";
import { isFoil, mainImage, showDate, tone } from "../words.js";
import { Shape } from "./Icon.jsx";
import Picture from "./Picture.jsx";

function Ring({ info }) {
  const around = 2 * Math.PI * 17;
  const filled = around * Math.min(1, (info.percent || 0) / 100);
  return (
    <svg className="ring" viewBox="0 0 44 44" role="img" aria-label={`Recycle on${info.percent == null ? "" : `, ${info.percent}% used`}`}>
      <circle cx="22" cy="22" r="22" fill="#fff" />
      <circle cx="22" cy="22" r="17" fill="none" stroke="#e0e4df" strokeWidth="5" />
      <circle cx="22" cy="22" r="17" fill="none" stroke={tone(info)} strokeWidth="5" strokeDasharray={`${filled} ${around}`} transform="rotate(-90 22 22)" />
      <g transform="translate(12.5 12.5) scale(.79)" fill="none" stroke="#1d1c22" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><Shape name="recycle" /></g>
    </svg>
  );
}

/** The small line at the bottom: how rare it is and how many you own. With recycle on, the ring says enough. */
function status({ info, values, owned }) {
  if (info?.changed_on) return `Changed ${showDate(info.changed_on)}`;
  if (info) return "";
  return [values.Rarity, owned > 1 && `x${owned}`].filter(Boolean).join(", ");
}

const Frame = () => (
  <svg className="fr" viewBox="0 0 630 880" preserveAspectRatio="none" aria-hidden="true">
    <path d="M44 210V74L74 44H330M586 120V806L556 836H74L44 806V640" />
    <path d="M60 210V150M570 170V300" />
    <path className="on" d="M350 41h26v6h-26zM384 41h10v6h-10zM402 41h5v6h-5zM586 330l-14-10v20zM40 590h8v26h-8zM40 560h8v14h-8zM40 540h8v8h-8z" />
  </svg>
);

/** big: the tilting card on the item page. src: an image that isn't uploaded yet. edit: what the photo editor listens to. bare: only the photo, for a small deck. from: where Back on the item page leads. */
export default function Card({ item, big = false, still = false, bare = false, image = mainImage(item), src, from, onClick, edit, cardRef }) {
  const { collectionOf } = useStore();
  const own = useRef(null);
  const ref = cardRef || own;
  const collection = collectionOf(item);
  const note = status(item);
  const ring = item.info && !item.info.changed_on;
  const Tag = big || still ? "div" : Link;

  function tilt(event) {
    if (event.pointerType !== "mouse") return;
    const box = ref.current.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
    ref.current.style.setProperty("--ry", `${(x - 0.5) * 16}deg`);
    ref.current.style.setProperty("--rx", `${(0.5 - y) * 12}deg`);
    ref.current.style.setProperty("--fx", `${100 - x * 100}%`);
  }
  const flat = () => ["--rx", "--ry", "--fx"].forEach((v) => ref.current.style.removeProperty(v));

  return (
    <Tag
      ref={ref}
      {...(Tag === Link && { to: `/items/${item.id}`, state: { from } })}
      className={["tc", isFoil(item) && "foil", big && "big", edit && "editing", item.info?.changed_on && "old"].filter(Boolean).join(" ")}
      style={{ "--c": collection.colour, "--ci": contrast(collection.colour, "#ffffff") >= 4.5 ? "#ffffff" : "#111113" }}
      onClick={onClick}
      onPointerMove={big ? tilt : undefined}
      onPointerLeave={big ? flat : undefined}
      {...edit}
    >
      {ring && !bare && <Ring info={item.info} />}
      <div className="a"><Picture image={image} src={src} big={big} /></div>
      {!bare && item.purchase?.buy_date && <div className="d">{showDate(item.purchase.buy_date)}</div>}
      <div className="k">{!bare && <span>{collection.name}</span>}</div>
      {!bare && <><div className="b">
        <div className="n">{item.name || "Name"}</div>
        {item.labels.length > 0 && <div className="l">{item.labels.map((label) => <span key={label}>{label}</span>)}</div>}
        {note && <div className="s">{note}</div>}
      </div>
      <Frame /></>}
    </Tag>
  );
}
