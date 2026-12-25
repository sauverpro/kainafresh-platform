/** One batch ID of a farm input, as returned by /api/input-batches. */
export interface InputBatchRecord {
  id: number | string;
  farm_input_id: number | string;
  farm_id: number | string;
  batch_code: string;
  expiry_date?: string | null;
  receipt_count: number | string;
  received_quantity: number | string;
  remaining_quantity: number | string;
  supplier_name?: string | null;
  supplier_contact?: string | null;
  unit_cost?: number | string | null;
  input_cost_currency?: string | null;
  storage_location?: string | null;
  last_received_on?: string | null;
  compost_batch_id?: number | string | null;
}

export const COMPOST_INPUT_TYPE = "Organic manure/compost";

export function isCompostType(type?: string | null): boolean {
  return (type || "").trim().toLowerCase() === COMPOST_INPUT_TYPE.toLowerCase();
}

export function batchesOfInput(
  batches: InputBatchRecord[],
  inputId: number | string | null | undefined,
): InputBatchRecord[] {
  return batches.filter(
    (batch) => String(batch.farm_input_id) === String(inputId ?? ""),
  );
}
