/** A batch number of an input type, as returned by /api/input-batches. */
export interface InputBatchRecord {
  id: number | string;
  input_type: string;
  batch_code: string;
  receipt_count: number | string;
  /** Details of the latest receipt, used to fill in the next one. */
  input_name?: string | null;
  input_unit?: string | null;
  supplier_name?: string | null;
  supplier_contact?: string | null;
  unit_cost?: number | string | null;
  input_cost_currency?: string | null;
  storage_location?: string | null;
  expiry_date?: string | null;
  compost_batch_id?: number | string | null;
  compost_harvested_at?: string | null;
}

/** One purchase or harvest of an input, from /api/farm-input-batches. */
export interface BatchReceipt {
  id: number | string;
  farm_input_id: number | string;
  input_batch_id?: number | string | null;
  batch_code?: string | null;
  received_quantity: number | string;
  remaining_quantity: number | string;
  supplier_name?: string | null;
  expiry_date?: string | null;
}

export interface InputBatchStock {
  id: string;
  code: string;
  receipts: number;
  received: number;
  remaining: number;
  /** Earliest expiry among receipts that still have stock. */
  expiry: string;
  supplier: string;
}

export const COMPOST_INPUT_TYPE = "Organic manure/compost";

const codePrefixes: Record<string, string> = {
  Seeds: "SEED",
  [COMPOST_INPUT_TYPE]: "COMP",
  Fertilizers: "FERT",
  Pesticides: "PEST",
  Herbicides: "HERB",
  Tools: "TOOL",
  Other: "OTH",
};

const sameText = (left?: string | null, right?: string | null): boolean =>
  (left || "").trim().toLowerCase() === (right || "").trim().toLowerCase();

export function isCompostType(type?: string | null): boolean {
  return sameText(type, COMPOST_INPUT_TYPE);
}

export function batchesOfType(
  batches: InputBatchRecord[],
  type: string,
): InputBatchRecord[] {
  return type.trim()
    ? batches.filter((batch) => sameText(batch.input_type, type))
    : [];
}

/** The next free number for a type, such as FERT-2026-003. */
export function nextBatchCode(batches: InputBatchRecord[], type: string): string {
  const used = new Set(
    batchesOfType(batches, type).map((batch) => batch.batch_code.toLowerCase()),
  );
  const prefix = `${codePrefixes[type] || "BATCH"}-${new Date().getFullYear()}-`;
  let number = 1;
  while (used.has(`${prefix}${String(number).padStart(3, "0")}`.toLowerCase())) {
    number += 1;
  }
  return `${prefix}${String(number).padStart(3, "0")}`;
}

/** Stock of one input, totalled by batch number. */
export function batchStockOfInput(
  receipts: BatchReceipt[],
  inputId: number | string | null | undefined,
): InputBatchStock[] {
  const totals = new Map<string, InputBatchStock>();
  for (const receipt of receipts) {
    if (
      !receipt.input_batch_id ||
      String(receipt.farm_input_id) !== String(inputId ?? "")
    ) {
      continue;
    }
    const id = String(receipt.input_batch_id);
    const total = totals.get(id) || {
      id,
      code: receipt.batch_code || `#${id}`,
      receipts: 0,
      received: 0,
      remaining: 0,
      expiry: "",
      supplier: "",
    };
    const remaining = Number(receipt.remaining_quantity) || 0;
    const expiry = receipt.expiry_date?.slice(0, 10) || "";
    total.receipts += 1;
    total.received += Number(receipt.received_quantity) || 0;
    total.remaining = Number((total.remaining + remaining).toFixed(2));
    if (remaining > 0 && expiry && (!total.expiry || expiry < total.expiry)) {
      total.expiry = expiry;
    }
    total.supplier = receipt.supplier_name || total.supplier;
    totals.set(id, total);
  }
  return [...totals.values()];
}
