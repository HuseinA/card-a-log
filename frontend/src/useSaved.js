import { useEffect, useRef, useState } from "react";

/**
 * A value that shows at once and is saved in the background.
 * One save runs at a time and the last choice wins, however slowly the server answers.
 * save returns something truthy when it worked. wait: milliseconds to wait for more changes.
 */
export function useSaved(value, save, wait = 0) {
  const [shown, setShown] = useState(value);
  const now = useRef({ waiting: false, busy: false, value });
  const latest = useRef();
  latest.current = { value, save };

  useEffect(() => {
    if (!now.current.waiting) setShown(value);
  }, [value]);

  async function send() {
    const s = now.current;
    clearTimeout(s.timer);
    if (s.busy || !s.waiting) return;
    s.busy = true;
    const sent = s.value;
    const worked = await latest.current.save(sent);
    s.busy = false;
    if (worked && s.value !== sent) return send();
    s.waiting = false;
    if (!worked) setShown(latest.current.value);
  }

  function change(next) {
    const s = now.current;
    s.value = next;
    s.waiting = true;
    setShown(next);
    clearTimeout(s.timer);
    if (wait) s.timer = setTimeout(send, wait);
    else send();
  }

  return [shown, change, send];
}
