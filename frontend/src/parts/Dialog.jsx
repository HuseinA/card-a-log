import { useEffect, useRef, useState } from "react";

/** onSave returns something truthy when it worked, and the dialog closes. */
export default function Dialog({ title, text, save = "Save", danger = false, onSave, onClose, children }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function submit(event) {
    event.preventDefault();
    event.stopPropagation();
    setBusy(true);
    const worked = await onSave();
    setBusy(false);
    if (worked) onClose();
  }

  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label={title}>
      <form onSubmit={submit}>
        <h2 style={{ fontSize: 23 }}>{title}</h2>
        {text && <p className="mut" style={{ marginTop: 6 }}>{text}</p>}
        {children}
        <div className="acts">
          <button className={danger ? "btn q danger" : "btn"} disabled={busy}>{save}</button>
          <button type="button" className="btn q" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
