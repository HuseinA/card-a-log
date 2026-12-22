import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import { paint } from "./colour.js";

const Store = createContext(null);
export const useStore = () => useContext(Store);

const NO_FILTER = { collection: 0, recycleOnly: false, labels: [], words: "" };

export function StoreProvider({ children }) {
  const [login, setLogin] = useState("checking"); // checking, out, in, failed
  const [items, setItems] = useState([]);
  const [collections, setCollections] = useState([]);
  const [settings, setSettings] = useState(null);
  const [filter, setFilter] = useState(NO_FILTER);
  const [message, setMessage] = useState(null);
  const libraryScroll = useRef(0);

  const say = useCallback((text, bad = false) => setMessage({ text, bad }), []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), message.bad ? 6000 : 2600);
    return () => clearTimeout(timer);
  }, [message]);

  const saveSettings = useCallback((next) => {
    setSettings(next);
    paint(next);
  }, []);

  const load = useCallback(async () => {
    try {
      const [s, c, i] = await Promise.all([api.get("/settings"), api.get("/collections"), api.get("/items")]);
      saveSettings(s);
      setCollections(c);
      setItems(i);
      setLogin("in");
    } catch (error) {
      setLogin(error.status === 401 ? "out" : "failed");
    }
  }, [saveSettings]);
  useEffect(() => void load(), [load]);

  /** Runs a request. Shows the problem and returns undefined when it fails. */
  const attempt = useCallback(async (work, done) => {
    try {
      const result = await work();
      if (done) say(done);
      return result ?? true;
    } catch (error) {
      if (error.status === 401) setLogin("out");
      else say(error.message, true);
    }
  }, [say]);

  const keepItem = useCallback(
    (item) => setItems((all) => (all.some((i) => i.id === item.id) ? all.map((i) => (i.id === item.id ? item : i)) : [item, ...all])),
    []
  );

  const value = useMemo(() => ({
    login, setLogin, load, items, setItems, keepItem, collections, setCollections, settings, setSettings, saveSettings,
    filter, setFilter, clearFilter: (more) => setFilter({ ...NO_FILTER, ...more }), message, say, attempt, libraryScroll,
    collectionOf: (item) => collections.find((c) => c.id === item.collection_id) || { name: "", colour: "#46566e", fields: [] },
  }), [login, load, items, keepItem, collections, settings, saveSettings, filter, message, say, attempt]);

  return <Store.Provider value={value}>{children}</Store.Provider>;
}
