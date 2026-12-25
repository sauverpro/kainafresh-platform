export interface CompostLog {
  id: number | string;
  log_date: string;
  temperature?: number | string | null;
  moisture?: number | string | null;
  turned: number | string;
  notes?: string | null;
}

export interface CompostBatch {
  id: number | string;
  input_batch_id: number | string;
  batch_code: string;
  farm_id: number | string;
  farm_name?: string | null;
  input_name?: string | null;
  input_unit?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  pile_length?: number | string | null;
  pile_width?: number | string | null;
  pile_height?: number | string | null;
  notes?: string | null;
  harvested_at?: string | null;
  harvest_quantity?: number | string | null;
  harvest_quality?: string | null;
  harvest_notes?: string | null;
  application_date?: string | null;
  remaining_quantity: number | string;
  feedstocks: {
    id: number | string;
    material: string;
    quantity_kg: number | string;
  }[];
  logs: CompostLog[];
  applications: {
    id: number | string;
    usage_date: string;
    quantity: number | string;
    application_method?: string | null;
    crop_name?: string | null;
    zone_name?: string | null;
  }[];
}

export interface PileForm {
  start_date: string;
  pile_length: string;
  pile_width: string;
  pile_height: string;
  feedstocks: Record<string, string>;
  notes: string;
}

export interface LogForm {
  log_date: string;
  temperature: string;
  moisture: string;
  turned: boolean;
  notes: string;
}

export interface CompostForm extends PileForm {
  end_date: string;
  logs: LogForm[];
  harvested_at: string;
  harvest_quality: string;
  harvest_notes: string;
  application_date: string;
}

export const feedstockMaterials = [
  "Dry leaves",
  "Green leaves",
  "Manure",
  "Paper",
  "Woody materials",
  "Eggshells",
];
export const compostQualities = ["Excellent", "Good", "Fair", "Poor"];

export const isTurned = (log: CompostLog): boolean => Number(log.turned) === 1;

export function localDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${String(now.getDate()).padStart(2, "0")}`;
}

export function localDateTime(): string {
  const now = new Date();
  return `${localDate()}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function emptyPile(): PileForm {
  return {
    start_date: "",
    pile_length: "",
    pile_width: "",
    pile_height: "",
    feedstocks: {},
    notes: "",
  };
}

export function emptyLog(): LogForm {
  return {
    log_date: "",
    temperature: "",
    moisture: "",
    turned: false,
    notes: "",
  };
}

export function emptyCompost(): CompostForm {
  return {
    ...emptyPile(),
    end_date: "",
    logs: [emptyLog()],
    harvested_at: "",
    harvest_quality: "",
    harvest_notes: "",
    application_date: "",
  };
}

const formNumber = (value?: number | string | null): string =>
  value == null || value === "" ? "" : String(Number(value));

export function pileFromBatch(batch: CompostBatch): PileForm {
  return {
    start_date: batch.start_date?.slice(0, 10) || "",
    pile_length: formNumber(batch.pile_length),
    pile_width: formNumber(batch.pile_width),
    pile_height: formNumber(batch.pile_height),
    feedstocks: Object.fromEntries(
      batch.feedstocks.map((item) => [
        item.material,
        formNumber(item.quantity_kg),
      ]),
    ),
    notes: batch.notes || "",
  };
}

/** Prefills the harvest form with what was already logged for a pile. */
export function compostFromBatch(batch: CompostBatch): CompostForm {
  return {
    ...emptyCompost(),
    ...pileFromBatch(batch),
    harvested_at: localDateTime(),
    logs: batch.logs.length
      ? batch.logs
          .map((log) => ({
            log_date: log.log_date.slice(0, 10),
            temperature: formNumber(log.temperature),
            moisture: formNumber(log.moisture),
            turned: isTurned(log),
            notes: log.notes || "",
          }))
          .reverse()
      : [emptyLog()],
  };
}

export function feedstockPayload(feedstocks: Record<string, string>) {
  return feedstockMaterials
    .filter((material) => Number(feedstocks[material]) > 0)
    .map((material) => ({
      material,
      quantity_kg: Number(feedstocks[material]),
    }));
}

const isLogFilled = (log: LogForm): boolean =>
  Boolean(log.log_date || log.temperature || log.moisture || log.turned);

export function hasCompostDetails(form: CompostForm): boolean {
  return Boolean(
    form.start_date ||
      form.end_date ||
      form.pile_length ||
      form.pile_width ||
      form.pile_height ||
      form.harvested_at ||
      form.harvest_quality ||
      form.harvest_notes.trim() ||
      form.application_date ||
      form.logs.some(isLogFilled) ||
      feedstockPayload(form.feedstocks).length,
  );
}

/** The compost record to save, or null for compost without details. */
export function compostPayload(form: CompostForm) {
  return hasCompostDetails(form)
    ? {
        ...form,
        feedstocks: feedstockPayload(form.feedstocks),
        logs: form.logs.filter(isLogFilled),
      }
    : null;
}

export function compostProblem(form: CompostForm): string | null {
  return form.logs.some(
    (log) => isLogFilled(log) && !log.temperature && !log.moisture && !log.turned,
  )
    ? "Each measurement row needs a temperature, a moisture, or a turning."
    : null;
}
