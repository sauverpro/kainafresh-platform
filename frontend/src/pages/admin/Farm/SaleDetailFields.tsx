import {
  buyerMarkets,
  buyerTypes,
  deliveryStatus,
  inputClass,
} from "./saleDetails";
import type {
  BuyerCategory,
  DeliveryDetails,
  DeliveryRecord,
} from "./saleDetails";

const labelClass = "block text-xs font-semibold text-gray-700";

export function BuyerCategoryFields({
  value,
  onChange,
}: {
  value: BuyerCategory;
  onChange: (changes: Partial<BuyerCategory>) => void;
}) {
  return (
    <>
      <label className={labelClass}>
        Buyer market *
        <select
          required
          value={value.buyer_market}
          onChange={(event) => onChange({ buyer_market: event.target.value })}
          className={inputClass}
        >
          <option value="">Select market…</option>
          {buyerMarkets.map((market) => (
            <option key={market} value={market}>
              {market}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Buyer type *
        <select
          required
          value={value.buyer_type}
          onChange={(event) => onChange({ buyer_type: event.target.value })}
          className={inputClass}
        >
          <option value="">Select type…</option>
          {buyerTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export function DeliveryFields({
  value,
  onChange,
  required,
  minDate,
}: {
  value: DeliveryDetails;
  onChange: (changes: Partial<DeliveryDetails>) => void;
  required: boolean;
  minDate?: string;
}) {
  const mark = required ? " *" : "";
  return (
    <fieldset className="grid gap-3 rounded-lg border border-gray-200 p-3 sm:col-span-2 sm:grid-cols-2">
      <legend className="px-1 text-xs font-bold text-gray-800">
        Delivery details{required ? "" : " (optional)"}
      </legend>
      <label className={labelClass}>
        Vehicle/truck plate{mark}
        <input
          required={required}
          maxLength={30}
          value={value.delivery_vehicle_plate}
          onChange={(event) =>
            onChange({ delivery_vehicle_plate: event.target.value })
          }
          className={`${inputClass} uppercase`}
        />
      </label>
      <label className={labelClass}>
        Driver name{mark}
        <input
          required={required}
          maxLength={255}
          value={value.delivery_driver_name}
          onChange={(event) =>
            onChange({ delivery_driver_name: event.target.value })
          }
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Driver ID{mark}
        <input
          required={required}
          maxLength={100}
          value={value.delivery_driver_id}
          onChange={(event) =>
            onChange({ delivery_driver_id: event.target.value })
          }
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Destination{mark}
        <input
          required={required}
          maxLength={1000}
          value={value.delivery_destination}
          onChange={(event) =>
            onChange({ delivery_destination: event.target.value })
          }
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Date of delivery{mark}
        <input
          required={required}
          type="date"
          min={minDate || undefined}
          value={value.delivery_date}
          onChange={(event) => onChange({ delivery_date: event.target.value })}
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Time of delivery{mark}
        <input
          required={required}
          type="time"
          value={value.delivery_time}
          onChange={(event) => onChange({ delivery_time: event.target.value })}
          className={inputClass}
        />
      </label>
      <p className="text-xs text-gray-500 sm:col-span-2">
        The sale stays pending until the customer confirms it from their link, or
        you attach the delivery note. Do either from Harvest History or the
        sale&apos;s delivery status in Farm Finances.
      </p>
    </fieldset>
  );
}

export function DeliveryStatusBadge({ sale }: { sale: DeliveryRecord }) {
  const status = deliveryStatus(sale);
  const tone = {
    Delivered: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    Pending: "bg-amber-50 text-amber-800 ring-amber-200",
    "No details": "bg-gray-100 text-gray-600 ring-gray-200",
  }[status];
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${tone}`}
    >
      {status}
    </span>
  );
}
