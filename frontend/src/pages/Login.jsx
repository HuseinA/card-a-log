import { useState } from "react";
import { api } from "../api.js";
import { useStore } from "../store.jsx";

export default function Login() {
  const { load } = useStore();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      await api.post("/auth/login", { code });
      await load();
    } catch (error) {
      setProblem(error.message);
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <img src="/icon.svg" alt="" width="96" height="96" />
      <h1>card</h1>
      <form onSubmit={submit}>
        <label className="fld" style={{ color: "var(--ink)" }}>Your code
          <input id="code" type="password" autoComplete="current-password" required autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <button className="btn w" style={{ marginTop: 14 }} disabled={busy}>Open my collection</button>
        <p role="alert" style={{ marginTop: 14, fontWeight: 600, minHeight: 24 }}>{problem}</p>
      </form>
    </div>
  );
}
