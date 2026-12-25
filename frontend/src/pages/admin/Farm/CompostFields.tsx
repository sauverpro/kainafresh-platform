import { Plus, Trash2 } from "lucide-react";
import {
  compostQualities,
  emptyLog,
  feedstockMaterials,
  hasCompostDetails,
  localDate,
  localDateTime,
} from "./compost";
import type { CompostForm, LogForm, PileForm } from "./compost";
import { inputClass } from "./saleDetails";

const labelClass = "block text-xs font-semibold text-gray-700";
const groupClass = "grid gap-3 rounded-lg border border-gray-200 bg-white p-3";
const legendClass = "px-1 text-xs font-bold text-gray-800";

/** Start date, pile dimensions, and feedstocks. Two grid columns wide. */
export function PileFields({
  value,
  onChange,
  required = true,
}: {
  value: PileForm;
  onChange: (changes: Partial<PileForm>) => void;
  required?: boolean;
}) {
  const mark = required ? " *" : "";
  return (
    <>
      <label className={labelClass}>
        Composting start date{mark}
        <input
          required={required}
          type="date"
          max={localDate()}
          value={value.start_date}
          onChange={(event) => onChange({ start_date: event.target.value })}
          className={inputClass}
        />
      </label>
      <fieldset className={`${groupClass} sm:col-span-2 sm:grid-cols-3`}>
        <legend className={legendClass}>Pile dimensions (metres)</legend>
        {(
          [
            ["pile_length", "Length"],
            ["pile_width", "Width"],
            ["pile_height", "Height"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className={labelClass}>
            {label}
            {mark}
            <input
              required={required}
              type="number"
              min="0.01"
              step="0.01"
              value={value[key]}
              onChange={(event) => onChange({ [key]: event.target.value })}
              className={inputClass}
            />
          </label>
        ))}
      </fieldset>
      <fieldset className={`${groupClass} sm:col-span-2 sm:grid-cols-3`}>
        <legend className={legendClass}>
          Feedstock inputs (kg), fill in the ones you used{mark}
        </legend>
        {feedstockMaterials.map((material) => (
          <label key={material} className={labelClass}>
            {material}
            <input
              type="number"
              min="0"
              step="0.01"
              value={value.feedstocks[material] ?? ""}
              onChange={(event) =>
                onChange({
                  feedstocks: {
                    ...value.feedstocks,
                    [material]: event.target.value,
                  },
                })
              }
              className={inputClass}
            />
          </label>
        ))}
      </fieldset>
    </>
  );
}

/** The compost section of the stock-in form. */
export function CompostFields({
  value,
  onChange,
}: {
  value: CompostForm;
  onChange: (changes: Partial<CompostForm>) => void;
}) {
  const hasDetails = hasCompostDetails(value);
  const updateLog = (index: number, changes: Partial<LogForm>) =>
    onChange({
      logs: value.logs.map((log, row) =>
        row === index ? { ...log, ...changes } : log,
      ),
    });

  return (
    <div className="grid gap-4 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 sm:col-span-2 sm:grid-cols-2">
      <h3 className="text-sm font-bold text-gray-900 sm:col-span-2">
        Compost details (optional)
        <span className="mt-1 block text-xs font-normal text-gray-600">
          Fill these in for compost made on the farm. Leave them empty for
          compost you bought.
        </span>
      </h3>
      <PileFields value={value} onChange={onChange} required={false} />
      <label className={`${labelClass} sm:order-first sm:col-start-2 sm:row-start-2`}>
        Composting end date
        <input
          type="date"
          min={value.start_date || undefined}
          max={value.harvested_at.slice(0, 10) || localDate()}
          value={value.end_date}
          onChange={(event) => onChange({ end_date: event.target.value })}
          className={inputClass}
        />
      </label>
      <fieldset className={`${groupClass} min-w-0 sm:col-span-2`}>
        <legend className={legendClass}>
          Daily/weekly measurements and turning dates
        </legend>
        {value.logs.map((log, index) => (
          <div
            key={index}
            className="grid items-end gap-3 border-b border-gray-100 pb-3 last:border-0 sm:grid-cols-[1fr_1fr_1fr_auto_auto]"
          >
            <label className={labelClass}>
              Date
              <input
                required={Boolean(log.temperature || log.moisture || log.turned)}
                type="date"
                min={value.start_date || undefined}
                max={value.harvested_at.slice(0, 10) || localDate()}
                value={log.log_date}
                onChange={(event) =>
                  updateLog(index, { log_date: event.target.value })
                }
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Temperature (°C)
              <input
                type="number"
                min="-20"
                max="100"
                step="0.1"
                value={log.temperature}
                onChange={(event) =>
                  updateLog(index, { temperature: event.target.value })
                }
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Moisture (%)
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={log.moisture}
                onChange={(event) =>
                  updateLog(index, { moisture: event.target.value })
                }
                className={inputClass}
              />
            </label>
            <label className="flex items-center gap-2 pb-3 text-xs font-semibold text-gray-700">
              <input
                type="checkbox"
                checked={log.turned}
                onChange={(event) =>
                  updateLog(index, { turned: event.target.checked })
                }
                className="accent-[#076935]"
              />
              Turned
            </label>
            <button
              type="button"
              aria-label={`Remove row ${index + 1}`}
              disabled={value.logs.length === 1}
              onClick={() =>
                onChange({ logs: value.logs.filter((_, row) => row !== index) })
              }
              className="mb-1.5 justify-self-start rounded p-2 text-gray-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => onChange({ logs: [...value.logs, emptyLog()] })}
          className="inline-flex items-center gap-1.5 justify-self-start rounded-lg border border-[#076935] px-3 py-2 text-xs font-semibold text-[#076935] hover:bg-emerald-50"
        >
          <Plus size={14} />
          Add measurement or turning
        </button>
      </fieldset>
      <label className={labelClass}>
        Harvest time{hasDetails ? " *" : ""}
        <input
          required={hasDetails}
          type="datetime-local"
          min={value.start_date ? `${value.start_date}T00:00` : undefined}
          max={localDateTime()}
          value={value.harvested_at}
          onChange={(event) => onChange({ harvested_at: event.target.value })}
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Harvest quality
        <select
          value={value.harvest_quality}
          onChange={(event) => onChange({ harvest_quality: event.target.value })}
          className={inputClass}
        >
          <option value="">Select quality…</option>
          {compostQualities.map((quality) => (
            <option key={quality} value={quality}>
              {quality}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Date of application
        <input
          type="date"
          min={value.harvested_at.slice(0, 10) || undefined}
          value={value.application_date}
          onChange={(event) => onChange({ application_date: event.target.value })}
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Quality notes
        <input
          value={value.harvest_notes}
          onChange={(event) => onChange({ harvest_notes: event.target.value })}
          className={inputClass}
        />
      </label>
    </div>
  );
}
