import { inputClass } from "./saleDetails";
import {
  localDate,
  waterTreatmentMethods,
  type WaterTreatmentForm,
} from "./waterTreatment";

const labelClass = "block text-xs font-semibold text-gray-700";

interface Props {
  value: WaterTreatmentForm;
  onChange: (changes: Partial<WaterTreatmentForm>) => void;
}

/** The details of one water treatment. */
export default function WaterTreatmentFields({ value, onChange }: Props) {
  const update = (field: keyof WaterTreatmentForm, text: string) =>
    onChange({ [field]: text });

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
        value={value[field]}
        onChange={(event) => update(field, event.target.value)}
        className={inputClass}
      />
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Treatment date *
          <input
            type="date"
            required
            max={localDate()}
            value={value.treatment_date}
            onChange={(event) => update("treatment_date", event.target.value)}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Treatment method *
          <select
            required
            value={value.treatment_method}
            onChange={(event) => update("treatment_method", event.target.value)}
            className={inputClass}
          >
            <option value="">Select method</option>
            {waterTreatmentMethods.map((method) => (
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
            value={value.next_treatment_date}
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
          value={value.notes}
          onChange={(event) => update("notes", event.target.value)}
          className={inputClass}
        />
      </label>
    </div>
  );
}
