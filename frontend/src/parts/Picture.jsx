import { box } from "../crop.js";
import { Shape } from "./Icon.jsx";

const percent = (n) => `${n * 100}%`;

/** A photo as it lies on the card, a new file (src), or a placeholder. */
export default function Picture({ image, src, big = false }) {
  if (src) return <span className="pic"><img src={src} alt="" /></span>;
  if (!image) return <div className="none"><svg viewBox="0 0 24 24" aria-hidden="true"><Shape name="image" /></svg></div>;
  const url = `/api/images/${image.id}`;
  const { width, height, left, top } = box(image);
  return (
    <span className="pic">
      {(width < 0.999 || height < 0.999) && <img className="behind" src={`${url}/card`} alt="" loading="lazy" decoding="async" />}
      <img
        src={`${url}/${big || image.zoom > 1.6 ? "full" : "card"}`} alt="" loading="lazy" decoding="async" draggable="false"
        style={{ position: "absolute", width: percent(width), height: percent(height), left: percent(left), top: percent(top) }}
      />
    </span>
  );
}
