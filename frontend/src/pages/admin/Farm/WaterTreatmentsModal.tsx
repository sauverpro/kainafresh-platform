import { useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import { apiDelete, apiPost, apiPut } from "../../../api/client";
import { inputClass } from "./saleDetails";

export interface WaterTreatmentRecord {
  id: number | string;
  water_resource_id: number | string;
  treatment_date: string;
  treatment_method: string;
  product_used?: string | null;
  dosage?: string | null;
  treated_by?: string | null;
  next_treatment_date?: string | null;
  notes?: string | null;
}

interface Props {
  source: { id: number | string; source_name: string };
  /** Treatments of this source, newest first. */
  treatments: WaterTreatmentRecord[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}

const methods = [
  "Chlorination",
  "Filtration",
  "Sedimentation",
  "UV treatment",
  "pH adjustment",
  "Boiling",
  "Other",
];
const labelClass = "block text-xs font-semibold text-gray-700";

function localDate(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

const emptyForm = () => ({
  treatment_date: localDate(),
  treatment_method: "",
  product_used: "",
  dosage: "",
  treated_by: "",
  next_treatment_date: "",
  notes: "",
});

/** Records the treatments applied to one water source. */
export default function WaterTreatmentsModal({
  source,
  treatments,
  onClose,
  onChanged,
}: Props) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const update = (field: keyof ReturnType<typeof emptyForm>, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm());
  };

  const edit = (item: WaterTreatmentRecord) => {
    setEditingId(item.id);
    setForm({
      treatment_date: item.treatment_date,
      treatment_method: item.treatment_method,
      product_used: item.product_used || "",
      dosage: item.dosage || "",
      treated_by: item.treated_by || "",
      next_treatment_date: item.next_treatment_date || "",
      notes: item.notes || "",
    });
  };

  const change = async (request: () => Promise<unknown>, message: string) => {
    setIsSaving(true);
    try {
      await request();
      toast.success(message);
      reset();
      await onChanged();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The treatment could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    void change(
      () =>
        editingId === null
          ? apiPost("/api/water-treatments", {
              ...form,
              water_resource_id: Number(source.id),
            })
          : apiPut(`/api/water-treatments/${editingId}`, form),
      editingId === null ? "Water treatment recorded." : "Water treatment updated.",
    );
  };

  const remove = (item: WaterTreatmentRecord) => {
    if (window.confirm(`Delete the treatment of ${item.treatment_date}?`)) {
      void change(
        () => apiDelete(`/api/water-treatments/${item.id}`),
        "Water treatment deleted.",
      );
    }
  };

  const textField = (
    field: "product_used" | "dosage" | "treated_by",
    label: string,
    maxLength: number,
    placeholder?: string,
  ) => (
    <label className={labelClass}>
      {label}
      <input
        maxLength={maxLength}
        placeholder={placeholder}
        value={form[field]}
        onChange={(event) => update(field, event.target.value)}
        className={inputClass}
      />
    </label>
  );

  return (
    <Modal
      open
      onClose={isSaving ? () => {} : onClose}
      size="lg"
      title={`Water treatment: ${source.source_name}`}
    >
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Treatment date *
            <input
              type="date"
              required
              max={localDate()}
              value={form.treatment_date}
              onChange={(event) => update("treatment_date", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            Treatment method *
            <select
              required
              value={form.treatment_method}
              onChange={(event) => update("treatment_method", event.target.value)}
              className={inputClass}
            >
              <option value="">Select method</option>
              {methods.map((method) => (
                <option key={method}>{method}</option>
              ))}
            </select>
          </label>
          {textField("product_used", "Product used", 150, "e.g. Calcium hypochlorite")}
          {textField("dosage", "Dosage", 100, "e.g. 2 mg per litre")}
          {textField("treated_by", "Treated by", 150)}
          <label className={labelClass}>
            Next treatment date
            <input
              type="date"
              value={form.next_treatment_date}
              onChange={(event) => update("next_treatment_date", event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        <label className={labelClass}>
          Notes
          <textarea
            rows={2}
            maxLength={2000}
            value={form.notes}
            onChange={(event) => update("notes", event.target.value)}
            className={inputClass}
          />
        </label>
        <div className="flex justify-end gap-2">
          {editingId !== null && (
            <button
              type="button"
              onClick={reset}
              disabled={isSaving}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel edit
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:opacity-50"
          >
            {isSaving && <LoaderCircle className="animate-spin" size={16} />}
            {editingId === null ? "Record treatment" : "Save changes"}
          </button>
        </div>
      </form>

      <h3 className="mt-6 text-sm font-bold text-gray-900">Treatment history</h3>
      {treatments.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">No treatment recorded yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100">
          {treatments.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-3">
              <div className="text-xs text-gray-600">
                <p className="text-sm font-semibold text-gray-900">
                  {item.treatment_date}, {item.treatment_method}
                </p>
                <p className="mt-1">
                  {[
                    item.product_used,
                    item.dosage,
                    item.treated_by && `by ${item.treated_by}`,
                    item.next_treatment_date && `next on ${item.next_treatment_date}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {item.notes && <p className="mt-1">{item.notes}</p>}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => edit(item)}
                  aria-label={`Edit treatment of ${item.treatment_date}`}
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-[#076935]"
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => remove(item)}
                  aria-label={`Delete treatment of ${item.treatment_date}`}
                  className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
