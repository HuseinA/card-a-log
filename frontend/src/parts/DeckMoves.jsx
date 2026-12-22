import { Component } from "react";

const EASE = "cubic-bezier(.2,.8,.2,1)";
const near = (box) => box.bottom > -200 && box.top < window.innerHeight + 200;
const from = (a, b, turn = 0) =>
  `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width}) rotate(${turn}deg)`;
const cards = () => [...document.querySelectorAll("main>.grid>.tc")];
const piles = () => new Map([...document.querySelectorAll("[data-deck]")].map((e) => [Number(e.dataset.deck), e.querySelector(".pile")]));

/**
 * Cards slide out of a deck when it opens and back in when it closes. It shows nothing itself.
 * This is a class because only a class can look at the page just before React changes it.
 */
export default class DeckMoves extends Component {
  getSnapshotBeforeUpdate(before) {
    const { open } = this.props; // undefined on pages without decks
    if (open === before.open || open === undefined || before.open === undefined) return null;
    if (window.matchMedia("(prefers-reduced-motion:reduce)").matches) return null;
    const flying = before.open ? cards().map((e) => [e, e.getBoundingClientRect()]).filter(([, box]) => near(box)).slice(0, 24) : [];
    return {
      piles: new Map([...piles()].map(([id, e]) => [id, e.getBoundingClientRect()])),
      flying: flying.map(([e, box]) => [e.cloneNode(true), box]),
    };
  }

  componentDidUpdate(before, _, old) {
    const { open } = this.props;
    if (open === before.open || open === undefined || before.open === undefined) return;
    const now = piles();
    if (document.activeElement === document.body) now.get(open || before.open)?.parentNode.focus({ preventScroll: true });
    if (!old) return;
    // The big decks shrink into the list at the top, and grow back
    for (const [id, pile] of now) {
      const a = old.piles.get(id), b = pile.getBoundingClientRect();
      if (a && Math.abs(a.width - b.width) > 2) pile.animate([{ transform: from(a, b) }, { transform: "none" }], { duration: 420, easing: EASE });
    }
    if (before.open) this.gather(old.flying, now.get(before.open)?.getBoundingClientRect());
    if (open) this.spread(old.piles.get(open));
  }

  spread(start) {
    if (!start) return;
    cards().forEach((card, n) => {
      const box = card.getBoundingClientRect();
      if (!near(box)) return;
      card.style.zIndex = 100 - n;
      card.animate([{ transform: from(start, box, (n % 2 ? 1 : -1) * Math.min(n, 4) * 1.5) }, { transform: "none" }], { duration: 520, delay: Math.min(n, 24) * 24, easing: EASE, fill: "backwards" })
        .onfinish = () => { card.style.zIndex = ""; };
    });
  }

  /** Copies of the cards fly over the new page. */
  gather(flying, end) {
    if (!end || !flying.length) return;
    const air = document.createElement("div");
    air.className = "fly";
    air.inert = true;
    document.body.append(air);
    const done = flying.reverse().map(([card, box], n) => {
      Object.assign(card.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      card.querySelectorAll("img").forEach((img) => { img.loading = "eager"; });
      air.append(card);
      const there = from(end, box);
      return card.animate([{ transform: "none", opacity: 1 }, { transform: there, opacity: 1, offset: 0.9 }, { transform: there, opacity: 0 }], { duration: 420, delay: n * 10, easing: "cubic-bezier(.5,0,.3,1)", fill: "both" }).finished;
    });
    Promise.allSettled(done).then(() => air.remove());
  }

  render() {
    return null;
  }
}
