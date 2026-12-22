import { useEffect } from "react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { paintRemembered } from "./colour.js";
import AddItem from "./pages/AddItem.jsx";
import Collections from "./pages/Collections.jsx";
import EditItem from "./pages/EditItem.jsx";
import Item from "./pages/Item.jsx";
import Library from "./pages/Library.jsx";
import Login from "./pages/Login.jsx";
import Recycle from "./pages/Recycle.jsx";
import Settings from "./pages/Settings.jsx";
import Icon from "./parts/Icon.jsx";
import { StoreProvider, useStore } from "./store.jsx";

paintRemembered();

const TABS = [["/", "library", "Library"], ["/recycle", "recycle", "Recycle"], ["/collections", "collections", "Collections"], ["/settings", "settings", "Settings"]];

function Pages() {
  const { login, load, message } = useStore();
  const { pathname } = useLocation();
  useEffect(() => { if (pathname !== "/") window.scrollTo(0, 0); }, [pathname]);

  let body;
  if (login === "checking") body = <p className="wait">Loading</p>;
  else if (login === "failed") body = <div className="wait"><p>Can't reach the server.</p><button className="btn" style={{ marginTop: 14 }} onClick={load}>Try again</button></div>;
  else if (login === "out") body = <Login />;
  else body = (
    <>
      <header>
        <div className="wrap">
          <NavLink className="logo" to="/"><img src="/icon.svg" alt="" width="34" height="34" />card</NavLink>
          <nav aria-label="Main">
            {TABS.map(([to, icon, name]) => (
              <NavLink key={to} to={to} end className={({ isActive }) => (isActive || (to === "/" && pathname.startsWith("/items")) ? "on" : "")}><Icon name={icon} /><span>{name}</span></NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap">
        <Routes>
          <Route path="/" element={<Library />} />
          <Route path="/items/new" element={<AddItem />} />
          <Route path="/items/:id" element={<Item key={pathname} />} />
          <Route path="/items/:id/edit" element={<EditItem />} />
          <Route path="/recycle" element={<Recycle />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
  return <>{body}{message && <div className={`toast ${message.bad ? "bad" : ""}`} role="status">{message.text}</div>}</>;
}

export default function App() {
  return <StoreProvider><Pages /></StoreProvider>;
}
