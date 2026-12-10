import { useEffect } from "react";
import { X, Minus, Plus, Trash2 } from "lucide-react";
function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout
}) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;
  const subtotal = items.reduce((acc, item) => acc + item.price * item.qty, 0);
  return <div className="fixed inset-0 z-50 flex justify-end bg-[#111615]/45 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside
    role="dialog"
    aria-modal="true"
    aria-label="Shopping bag"
    className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#e4dfd6] shadow-2xl flex flex-col"
  >
        <div className="px-6 py-5 border-b border-[#e4dfd6] flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em] text-[#0b4a41] font-bold">
              Your Selection
            </div>
            <h2 className="font-serif-display text-2xl text-[#111615]">Shopping Bag</h2>
          </div>
          <button
    type="button"
    onClick={onClose}
    autoFocus
    aria-label="Close shopping bag"
    className="w-8 h-8 rounded-full border border-[#e4dfd6] flex items-center justify-center hover:border-[#0b4a41] cursor-pointer"
  >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[#e4dfd6]">
          {items.length === 0 ? <div className="text-center py-16 text-xs text-[#585b56]">
              Your shopping bag is currently empty. Add skincare formulas from Product to begin.
            </div> : items.map((item) => <div key={item.id} className="py-4 flex gap-3.5 items-center">
                <img
    src={item.image}
    alt={item.name}
    className="w-16 h-16 rounded-lg object-cover border border-[#e4dfd6] shrink-0"
    referrerPolicy="no-referrer"
  />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[#111615] truncate">{item.name}</div>
                  <div className="text-xs text-[#585b56] tabular-nums mb-2">
                    RM {item.price.toFixed(2)}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
    type="button"
    onClick={() => onUpdateQty(item.id, -1)}
    aria-label="Decrease quantity"
    className="w-7 h-7 rounded-md border border-[#e4dfd6] flex items-center justify-center hover:border-[#0b4a41] cursor-pointer"
  >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-semibold tabular-nums w-5 text-center">
                      {item.qty}
                    </span>
                    <button
    type="button"
    onClick={() => onUpdateQty(item.id, 1)}
    disabled={item.qty >= item.stock}
    aria-label="Increase quantity"
    className="w-7 h-7 rounded-md border border-[#e4dfd6] flex items-center justify-center hover:border-[#0b4a41] disabled:opacity-40 cursor-pointer"
  >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
    type="button"
    onClick={() => onRemove(item.id)}
    aria-label="Remove item"
    className="ml-auto text-xs text-[#a43545] hover:underline flex items-center gap-1 cursor-pointer"
  >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>)}
        </div>

        <div className="px-6 py-5 border-t border-[#e4dfd6] bg-[#f5f3ee]">
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm font-semibold text-[#111615]">Subtotal</span>
            <span className="text-lg font-bold text-[#0b4a41] tabular-nums">
              RM {subtotal.toFixed(2)}
            </span>
          </div>
          <button
    type="button"
    disabled={items.length === 0}
    onClick={onCheckout}
    className="w-full py-3 rounded-full bg-[#0b4a41] text-white text-xs font-semibold hover:bg-[#111615] disabled:opacity-40 transition-colors cursor-pointer"
  >
            Proceed to Checkout &rarr;
          </button>
        </div>
      </aside>
    </div>;
}
export {
  CartDrawer
};
