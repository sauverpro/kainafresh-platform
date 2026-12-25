import { useMemo, useState } from "react";
import type { StockWriteOff } from "../../store/useStockStore";

type Grouping = "crop" | "harvest" | "customer";

const groupLabels: Record<Grouping, string> = {
  crop: "Crop",
  harvest: "Harvest",
  customer: "Customer",
};

const cropName = (item: StockWriteOff): string =>
  item.crop_name || "Crop unavailable";

function groupOf(item: StockWriteOff, grouping: Grouping) {
  if (grouping === "crop") return { id: cropName(item), label: cropName(item) };
  if (grouping === "harvest") {
    return {
      id: String(item.harvest_id),
      label: `${cropName(item)} · ${item.harvest_date.slice(0, 10)}`,
    };
  }
  return {
    id: `${item.farm_customer_id ?? ""}:${item.customer_id ?? ""}`,
    label: item.customer_name || "No customer",
  };
}

const formatRwf = (value: number): string =>
  `RWF ${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export default function StockWriteOffHistory({
  writeOffs,
}: {
  writeOffs: StockWriteOff[];
}) {
  const [grouping, setGrouping] = useState<Grouping>("crop");

  const groups = useMemo(() => {
    const totals = new Map<
      string,
      { label: string; unit: string; quantity: number; value: number }
    >();
    for (const item of writeOffs) {
      const group = groupOf(item, grouping);
      const unit = item.unit || "units";
      // Different units cannot be added together, so they get their own line.
      const key = `${group.id}|${unit}`;
      const current = totals.get(key) || {
        label: group.label,
        unit,
        quantity: 0,
        value: 0,
      };
      current.quantity += Number(item.quantity);
      current.value += Number(item.loss_value) || 0;
      totals.set(key, current);
    }
    return Array.from(totals, ([key, total]) => ({ key, ...total })).sort(
      (left, right) => right.value - left.value,
    );
  }, [grouping, writeOffs]);

  if (writeOffs.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-gray-500">
        No faulty stock has been written off yet.
      </p>
    );
  }

  const headClass =
    "bg-gray-50 border-b border-gray-200 text-gray-500 uppercase tracking-wider dark:bg-white/5 dark:border-white/10 dark:text-gray-400";
  const cellClass = "px-5 py-3.5 text-gray-700 dark:text-gray-300";

  return (
    <div className="text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            Losses by {groupLabels[grouping].toLowerCase()}
          </h2>
          <p className="mt-1 text-gray-500">
            Value is the quantity at the price the customer was charged.
          </p>
        </div>
        <label className="font-medium text-gray-600 dark:text-gray-300">
          Group by{" "}
          <select
            value={grouping}
            onChange={(event) => setGrouping(event.target.value as Grouping)}
            className="ml-1 rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-gray-800"
          >
            {Object.entries(groupLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className={headClass}>
            <tr>
              <th className="px-5 py-3 font-semibold">{groupLabels[grouping]}</th>
              <th className="px-5 py-3 font-semibold">Quantity lost</th>
              <th className="px-5 py-3 font-semibold">Value lost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/5">
            {groups.map((group) => (
              <tr key={group.key}>
                <td className={`${cellClass} font-semibold`}>{group.label}</td>
                <td className={cellClass}>
                  {group.quantity.toLocaleString()} {group.unit}
                </td>
                <td className={`${cellClass} font-semibold text-red-600`}>
                  {formatRwf(group.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="p-4 pt-6 text-sm font-bold text-gray-900 dark:text-white">
        All write-offs
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead className={headClass}>
            <tr>
              {[
                "Date",
                "Produce",
                "Customer",
                "Quantity",
                "Value",
                "What happened",
                "Reason",
                "Recorded by",
              ].map((label) => (
                <th key={label} className="px-5 py-3 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/5">
            {writeOffs.map((item) => (
              <tr key={item.id}>
                <td className={`${cellClass} whitespace-nowrap`}>
                  {item.write_off_date.slice(0, 10)}
                </td>
                <td className={cellClass}>
                  <span className="font-semibold">{cropName(item)}</span>
                  {item.variety && ` · ${item.variety}`}
                  <p className="mt-0.5 text-gray-400">
                    Harvested {item.harvest_date.slice(0, 10)}
                  </p>
                </td>
                <td className={cellClass}>{item.customer_name || "—"}</td>
                <td className={`${cellClass} whitespace-nowrap`}>
                  {Number(item.quantity).toLocaleString()} {item.unit || "units"}
                </td>
                <td className={`${cellClass} whitespace-nowrap`}>
                  {formatRwf(Number(item.loss_value) || 0)}
                </td>
                <td className={cellClass}>{item.disposal_method}</td>
                <td className={`${cellClass} max-w-60 break-words`}>
                  {item.reason}
                </td>
                <td className={cellClass}>{item.recorded_by_name || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
