import { useId, useState } from "react";
import { useStore } from "../store.jsx";
import { countLabels } from "../words.js";

export default function LabelBox({ labels, onChange }) {
  const { items } = useStore();
  const [text, setText] = useState("");
  const listId = useId();
  const known = countLabels(items).map(([name]) => name);

  function add(typed) {
    const name = typed.trim();
    setText("");
    if (!name || labels.some((l) => l.toLowerCase() === name.toLowerCase())) return;
    onChange([...labels, known.find((k) => k.toLowerCase() === name.toLowerCase()) || name]);
  }

  return (
    <div className="lbs">
      {labels.map((label) => (
        <button type="button" key={label} aria-label={`Remove label ${label}`} onClick={() => onChange(labels.filter((l) => l !== label))}>{label}</button>
      ))}
      <input
        list={listId} value={text} maxLength={40} placeholder="Add a label" aria-label="Add a label"
        onChange={(e) => (known.includes(e.target.value) && !e.nativeEvent.inputType?.startsWith("insertText") ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(text); } }}
        onBlur={() => add(text)}
      />
      <datalist id={listId}>{known.filter((k) => !labels.includes(k)).map((k) => <option key={k} value={k} />)}</datalist>
    </div>
  );
}
