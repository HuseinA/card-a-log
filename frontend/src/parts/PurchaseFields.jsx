const number = (text) => (text === "" ? null : Math.max(0, Math.round(Number(text))));

export const EMPTY_PURCHASE = { expense_id: null, buy_date: null, price: null, quantity: 1, warranty_months: null };

export default function PurchaseFields({ value, onChange }) {
  const set = (part) => onChange({ ...value, ...part });
  return (
    <div className="two">
      <label className="fld">Buy date<input id="buy-date" type="date" value={value.buy_date || ""} onChange={(e) => set({ buy_date: e.target.value || null })} /></label>
      <label className="fld">Price for all<input id="price" type="number" inputMode="numeric" min="0" step="1" placeholder="Optional" value={value.price ?? ""} onChange={(e) => set({ price: number(e.target.value) })} /></label>
      <label className="fld">Quantity<input id="quantity" type="number" inputMode="numeric" min="1" max="500" step="1" required value={value.quantity ?? ""} onChange={(e) => set({ quantity: number(e.target.value) })} /></label>
      <label className="fld">Warranty (months)<input id="warranty" type="number" inputMode="numeric" min="1" max="600" step="1" placeholder="None" value={value.warranty_months ?? ""} onChange={(e) => set({ warranty_months: number(e.target.value) || null })} /></label>
    </div>
  );
}
