export interface BuyerCategory {
  buyer_market: string;
  buyer_type: string;
}

export interface DeliveryDetails {
  delivery_vehicle_plate: string;
  delivery_driver_name: string;
  delivery_driver_id: string;
  delivery_destination: string;
  delivery_date: string;
  delivery_time: string;
}

/** Delivery columns as returned by /api/farm-revenues. */
export type DeliveryRecord = {
  [Key in keyof DeliveryDetails]?: string | null;
} & {
  delivery_note?: string | null;
  delivery_note_name?: string | null;
  delivered_at?: string | null;
  delivery_link_sent_at?: string | null;
  delivery_link_channel?: string | null;
  delivery_link_recipient?: string | null;
  delivery_confirmed_at?: string | null;
  delivery_confirmed_by?: string | null;
  delivery_confirmation_notes?: string | null;
};

export const buyerMarkets = ["Local", "Export"];
export const buyerTypes = ["Wholesale", "Retail"];

export const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935] disabled:cursor-not-allowed disabled:bg-gray-50";

export function emptyBuyerCategory(): BuyerCategory {
  return { buyer_market: "", buyer_type: "" };
}

export function emptyDelivery(): DeliveryDetails {
  return {
    delivery_vehicle_plate: "",
    delivery_driver_name: "",
    delivery_driver_id: "",
    delivery_destination: "",
    delivery_date: "",
    delivery_time: "",
  };
}

export function deliveryFromRecord(record: DeliveryRecord): DeliveryDetails {
  return {
    delivery_vehicle_plate: record.delivery_vehicle_plate || "",
    delivery_driver_name: record.delivery_driver_name || "",
    delivery_driver_id: record.delivery_driver_id || "",
    delivery_destination: record.delivery_destination || "",
    delivery_date: record.delivery_date?.slice(0, 10) || "",
    delivery_time: record.delivery_time?.slice(0, 5) || "",
  };
}

export function hasAnyDelivery(delivery: DeliveryDetails): boolean {
  return Object.keys(emptyDelivery()).some((key) =>
    delivery[key as keyof DeliveryDetails].trim(),
  );
}

export function isDeliveryComplete(delivery: DeliveryDetails): boolean {
  return Object.keys(emptyDelivery()).every((key) =>
    delivery[key as keyof DeliveryDetails].trim(),
  );
}

export type DeliveryStatus = "Delivered" | "Pending" | "No details";

export function deliveryStatus(record: DeliveryRecord): DeliveryStatus {
  if (record.delivery_note) return "Delivered";
  return record.delivery_date ? "Pending" : "No details";
}

/** True for the statuses that stop a crop from being harvested again. */
export function isHarvestedStatus(status?: string | null): boolean {
  return ["harvested", "completed"].includes((status || "").trim().toLowerCase());
}

/** Turns an /uploads path from the API into a link the browser can open. */
export function uploadUrl(path: string): string {
  const base =
    import.meta.env.VITE_API_BASE_URL ||
    (window.location.hostname === "localhost"
      ? `${window.location.protocol}//localhost:8000`
      : window.location.origin);
  return `${base}${path}`;
}
