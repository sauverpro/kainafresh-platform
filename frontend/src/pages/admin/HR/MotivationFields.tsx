import {
  certificateTitles,
  hasCertificate,
  hasPrize,
  motivationTypes,
  type MotivationForm,
} from "./motivation";

const fieldClass =
  "mt-1 w-full rounded-xl border border-gray-300 bg-white p-2.5 text-sm font-medium outline-none focus:border-[#076935]";
const labelClass = "block text-sm font-bold text-gray-800";

interface Props {
  value: MotivationForm;
  onChange: (changes: Partial<MotivationForm>) => void;
}

/** The optional motivation given to the employee with a review. */
export default function MotivationFields({ value, onChange }: Props) {
  return (
    <fieldset className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
      <legend className="px-1 text-sm font-bold text-gray-900">
        Motivation (optional)
      </legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Motivation given
          <select
            value={value.motivation_type}
            onChange={(event) => onChange({ motivation_type: event.target.value })}
            className={fieldClass}
          >
            <option value="">None</option>
            {motivationTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        {hasPrize(value.motivation_type) && (
          <label className={labelClass}>
            Prize amount (RWF) <span className="text-red-500">*</span>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              value={value.prize_amount}
              onChange={(event) => onChange({ prize_amount: event.target.value })}
              className={fieldClass}
            />
          </label>
        )}
        {hasCertificate(value.motivation_type) && (
          <>
            <label className={labelClass}>
              Certificate title <span className="text-red-500">*</span>
              <input
                required
                maxLength={100}
                list="certificate-titles"
                placeholder="Choose or type a title"
                value={value.certificate_title}
                onChange={(event) =>
                  onChange({ certificate_title: event.target.value })
                }
                className={fieldClass}
              />
              <datalist id="certificate-titles">
                {certificateTitles.map((title) => (
                  <option key={title} value={title} />
                ))}
              </datalist>
            </label>
            <label className={labelClass}>
              CEO name <span className="text-red-500">*</span>
              <input
                required
                maxLength={100}
                value={value.certificate_ceo_name}
                onChange={(event) =>
                  onChange({ certificate_ceo_name: event.target.value })
                }
                className={fieldClass}
              />
            </label>
            <p className="text-xs text-gray-600 sm:col-span-2">
              After you save, download the certificate from the review list. It
              uses the logo from Global Settings.
            </p>
          </>
        )}
      </div>
    </fieldset>
  );
}
