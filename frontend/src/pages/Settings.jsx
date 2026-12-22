import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { paint, readCode } from "../colour.js";
import { useStore } from "../store.jsx";
import { useSaved } from "../useSaved.js";

const READY = ["#123a2d", "#3a1024", "#16325c", "#4a3aa7", "#c8502b", "#f2c230", "#bfe3d0", "#f6d5dc"];

export default function Settings() {
  const { attempt, setLogin } = useStore();
  const logOut = async () => { if (await attempt(() => api.post("/auth/logout"))) setLogin("out"); };
  return (
    <>
      <div className="head"><h1>Settings</h1></div>
      <div style={{ maxWidth: 640 }}>
        <Colour />
        <Categories />
        <Code />
        <button className="btn q" style={{ marginTop: 20 }} onClick={logOut}>Log out</button>
      </div>
    </>
  );
}

function Colour() {
  const { settings, saveSettings, attempt } = useStore();
  const { colour_mode: mode, colour_code: code } = settings;
  const [text, setText] = useState(code);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function choose(change) {
    const next = { ...settings, ...change };
    saveSettings(next); // show it at once
    clearTimeout(timer.current); // the colour picker sends many changes, so save the last one
    timer.current = setTimeout(() => attempt(() => api.patch("/settings", { colour_mode: next.colour_mode, colour_code: next.colour_code })), 400);
    paint(next);
  }
  function typed(value) {
    setText(value);
    const found = value.replace("#", "").trim().length === 6 && readCode(value);
    if (found) choose({ colour_code: found });
  }
  function finish() {
    const found = readCode(text);
    if (found) { setText(found); if (found !== code) choose({ colour_code: found }); }
  }

  return (
    <section className="paper">
      <h2>Colour</h2>
      <div className="seg" role="group" aria-label="Colour" style={{ marginTop: 14 }}>
        {[["light", "Light"], ["dark", "Dark"], ["custom", "My colour"]].map(([value, name]) => <button key={value} aria-pressed={mode === value} onClick={() => choose({ colour_mode: value })}>{name}</button>)}
      </div>
      {mode === "custom" && (
        <>
          <div className="cc">
            <input type="color" aria-label="Pick a colour" value={code} onChange={(e) => { setText(e.target.value); choose({ colour_code: e.target.value }); }} />
            <label className="fld">Colour code<input id="colour-code" value={text} maxLength={8} spellCheck="false" autoComplete="off" onChange={(e) => typed(e.target.value)} onBlur={finish} onKeyDown={(e) => e.key === "Enter" && finish()} /></label>
          </div>
          <p className="err" role="alert">{!readCode(text) && "Use a code like #123a2d"}</p>
          <div className="sws">{READY.map((c) => <button key={c} style={{ "--w": c }} aria-label={c} aria-pressed={c === code} onClick={() => { setText(c); choose({ colour_code: c }); }} />)}</div>
          <p className="mut" style={{ marginTop: 14 }}>The text turns light or dark by itself so it stays readable.</p>
        </>
      )}
    </section>
  );
}

function Categories() {
  const { settings, setSettings, attempt } = useStore();
  const [hidden, change] = useSaved(settings.hidden_categories, async (hidden_categories) => {
    const saved = await attempt(() => api.patch("/settings", { hidden_categories }));
    if (saved) setSettings((now) => ({ ...now, hidden_categories }));
    return saved;
  });
  const toggle = (name, show) => change(show ? hidden.filter((h) => h !== name) : [...hidden, name]);
  return (
    <section className="paper">
      <h2>Expense categories in the search</h2>
      <p className="mut">{settings.expense_search ? "Switched-off categories never appear when you add an item" : "The expense database isn't connected, so items are added by hand."}</p>
      {settings.expense_categories.map((name) => (
        <div key={name} className="row" style={{ padding: "13px 0", borderBottom: "1px solid var(--pl)" }}>
          <b>{name}</b>
          <label className="sw"><input type="checkbox" aria-label={name} checked={!hidden.includes(name)} onChange={(e) => toggle(name, e.target.checked)} /><span /></label>
        </div>
      ))}
    </section>
  );
}

function Code() {
  const { attempt } = useStore();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  async function save(event) {
    event.preventDefault();
    if (await attempt(() => api.post("/auth/code", { current, new: next }), "Code changed. Other devices are logged out.")) { setCurrent(""); setNext(""); }
  }
  return (
    <form className="paper" style={{ marginTop: 16 }} onSubmit={save}>
      <h2>Your code</h2>
      <p className="mut">Changing it logs out your other devices</p>
      <div className="two">
        <label className="fld">Current code<input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
        <label className="fld">New code<input type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} /></label>
      </div>
      <div className="acts"><button className="btn">Change code</button></div>
    </form>
  );
}
