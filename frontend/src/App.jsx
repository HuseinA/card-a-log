import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { paintRemembered } from "./colour.js";
import AddItem from "./pages/AddItem.jsx";
import EditItem from "./pages/EditItem.jsx";
import Item from "./pages/Item.jsx";
import Library from "./pages/Library.jsx";
import Login from "./pages/Login.jsx";
import Recycle from "./pages/Recycle.jsx";
import Settings from "./pages/Settings.jsx";
import DeckMoves from "./parts/DeckMoves.jsx";
import Header from "./parts/Header.jsx";
import { StoreProvider, useStore } from "./store.jsx";
import { openDeck } from "./useFilter.js";

paintRemembered();

function Pages() {
  const { login, load, message } = useStore();
  const { pathname } = useLocation();
  const open = openDeck(pathname);
  useEffect(() => { if (open === undefined) window.scrollTo(0, 0); }, [open, pathname]);

  let body;
  if (login === "checking") body = <p className="wait">Loading</p>;
  else if (login === "failed") body = <div className="wait"><p>Can't reach the server.</p><button className="btn" style={{ marginTop: 14 }} onClick={load}>Try again</button></div>;
  else if (login === "out") body = <Login />;
  else body = (
    <>
      <Header />
      <main className="wrap">
        <Routes>
          <Route path="/" element={<Library />} />
          <Route path="/items/new" element={<AddItem />} />
          <Route path="/items/:id" element={<Item key={pathname} />} />
          <Route path="/items/:id/edit" element={<EditItem key={pathname} />} />
          <Route path="/recycle" element={<Recycle />} />
          <Route path="/collections/:id" element={<Library />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <DeckMoves open={open} />
    </>
  );
  return <>{body}{message && <div className={`toast ${message.bad ? "bad" : ""}`} role="status">{message.text}</div>}</>;
}

export default function App() {
  return <StoreProvider><Pages /></StoreProvider>;
}
