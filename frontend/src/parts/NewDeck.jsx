import { useState } from "react";
import CollectionDialog from "./CollectionDialog.jsx";
import Icon from "./Icon.jsx";

export default function NewDeck({ small = false }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button className="deck" aria-label="New collection" onClick={() => setAsking(true)}>
        <span className="pile"><span className="nothing"><Icon name="add" />{!small && "New collection"}</span></span>
        {small && <span className="under"><b>New</b></span>}
      </button>
      {asking && <CollectionDialog collection={{ name: "", colour: null, fields: [] }} onClose={() => setAsking(false)} />}
    </>
  );
}
