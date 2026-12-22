import { Shape } from "./Icon.jsx";

/** An image from the server, a new file (src), or a placeholder. */
export default function Picture({ id, src, size = "small", alt = "" }) {
  if (id || src) return <img src={src || `/api/images/${id}/${size}`} alt={alt} loading="lazy" decoding="async" />;
  return <div className="none"><svg viewBox="0 0 24 24" aria-hidden="true"><Shape name="image" /></svg></div>;
}
