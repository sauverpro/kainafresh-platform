import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import Modal from "../ui/Modal";
import { useStockStore, type Stock } from "../../store/useStockStore";

const disposalMethods = ["Destroyed", "Composted", "Animal feed", "Other"];
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935]";
const labelClass = "block text-xs font-semibold text-gray-700";

function todayDate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${String(today.getDate()).padStart(2, "0")}`;
}

export default function StockWriteOffModal({
  stock,
  onClose,
}: {
  stock: Stock;
  onClose: () => void;
}) {
  const writeOffStock = useStockStore((s) => s.writeOffStock);
  const available = Number(stock.quantity);
  const unit = stock.unit_code ?? "units";
  const [quantity, setQuantity] = useState(String(available));
  const [date, setDate] = useState(todayDate);
  const [method, setMethod] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    const ok = await writeOffStock(stock.id, {
      quantity: Number(quantity),
      write_off_date: date,
      disposal_method: method,
      reason: reason.trim(),
    });
    setSaving(false);
    if (ok) {
      toast.success(`${Number(quantity).toLocaleString()} ${unit} written off.`);
      onClose();
    } else {
      toast.error(useStockStore.getState().error ?? "Failed to write off stock");
    }
  };

  return (
    <Modal open onClose={onClose} title="Write off faulty stock" size="md">
      <form onSubmit={(event) => void save(event)} className="space-y-4">
        <p className="text-sm text-gray-600">
          {[stock.product_name, stock.variety].filter(Boolean).join(" · ")} (№
          {stock.id}): {available.toLocaleString()} {unit} faulty.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Quantity to write off ({unit}) *
            <input
              type="number"
              required
              min="0.001"
              step="0.001"
              max={available}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            Date *
            <input
              type="date"
              required
              max={todayDate()}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            What happened to it *
            <select
              required
              value={method}
              onChange={(event) => setMethod(event.target.value)}
              className={inputClass}
            >
              <option value="">Select…</option>
              {disposalMethods.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Reason *
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Write-offs cannot be undone. Revenue does not change, because the
          recall has already accounted for it.
        </p>
        <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Write off"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
