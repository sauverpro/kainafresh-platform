import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, Pencil, Plus, Sprout, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import { apiDelete, apiGet, apiPost, apiPut } from "../../../api/client";
import { PileFields } from "./CompostFields";
import {
  emptyLog,
  emptyPile,
  feedstockPayload,
  isTurned,
  localDate,
  pileFromBatch,
} from "./compost";
import type { CompostBatch, CompostLog, LogForm, PileForm } from "./compost";
import { inputClass } from "./saleDetails";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
}

interface StartForm extends PileForm {
  farm_id: string;
  batch_code: string;
}

interface Props {
  farms: FarmRecord[];
  /** Suggested batch number for a new pile. */
  nextCode: string;
  onChanged: () => void;
  /** Opens the stock-in form for a finished pile. */
  onHarvest: (batch: CompostBatch) => void;
}

const labelClass = "block text-xs font-semibold text-gray-700";
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:opacity-60";
const secondaryButton =
  "rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

const amount = (value?: number | string | null): string =>
  (Number(value) || 0).toLocaleString();

const todayLog = (): LogForm => ({ ...emptyLog(), log_date: localDate() });

export default function CompostBatches({
  farms,
  nextCode,
  onChanged,
  onHarvest,
}: Props) {
  const [batches, setBatches] = useState<CompostBatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pile, setPile] = useState<StartForm | null>(null);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [openId, setOpenId] = useState<number | string | null>(null);
  const [log, setLog] = useState<LogForm>(todayLog);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response =
        await apiGet<ApiResponse<CompostBatch[]>>("/api/compost-batches");
      if (!Array.isArray(response.data)) {
        throw new Error("Compost batches could not be loaded.");
      }
      setBatches(response.data);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openBatch = batches.find((batch) => String(batch.id) === String(openId));
  /** Runs one change and shows the returned batch. */
  const submit = async (
    request: () => Promise<ApiResponse<CompostBatch>>,
    success: string,
  ): Promise<CompostBatch | null> => {
    setIsSaving(true);
    try {
      const { data } = await request();
      if (!data) throw new Error("The compost batch could not be saved.");
      setBatches((current) =>
        current.some((batch) => String(batch.id) === String(data.id))
          ? current.map((batch) =>
              String(batch.id) === String(data.id) ? data : batch,
            )
          : [data, ...current],
      );
      toast.success(success);
      return data;
    } catch (error) {
      toast.error(errorMessage(error));
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const updatePile = (changes: Partial<StartForm>) =>
    setPile((current) => (current ? { ...current, ...changes } : current));

  const openEdit = (batch: CompostBatch) => {
    setEditingId(batch.id);
    setOpenId(null);
    setPile({
      ...pileFromBatch(batch),
      farm_id: String(batch.farm_id),
      batch_code: batch.batch_code,
    });
  };

  const closePile = () => {
    setPile(null);
    setEditingId(null);
  };

  const savePile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pile) return;
    const feedstocks = feedstockPayload(pile.feedstocks);
    if (feedstocks.length === 0) {
      toast.error("Enter the quantity of at least one feedstock.");
      return;
    }
    const payload = { ...pile, batch_code: pile.batch_code.trim(), feedstocks };
    const saved = await submit(
      () =>
        editingId
          ? apiPut(`/api/compost-batches/${editingId}`, payload)
          : apiPost("/api/compost-batches", payload),
      editingId ? "Compost batch updated." : "Compost batch started.",
    );
    if (saved) {
      closePile();
      setLog(todayLog());
      setOpenId(saved.id);
      onChanged();
    }
  };

  const saveLog = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const saved = await submit(
      () => apiPost(`/api/compost-batches/${openId}/logs`, log),
      "Log saved.",
    );
    if (saved) setLog(todayLog());
  };

  const deleteLog = async (item: CompostLog) => {
    if (!window.confirm(`Delete the log of ${formatDate(item.log_date)}?`)) return;
    await submit(() => apiDelete(`/api/compost-logs/${item.id}`), "Log deleted.");
  };

  const deleteBatch = async (batch: CompostBatch) => {
    if (
      !window.confirm(
        `Delete compost batch ${batch.batch_code} and its logs? This cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      await apiDelete(`/api/compost-batches/${batch.id}`);
      setOpenId(null);
      setBatches((current) =>
        current.filter((item) => String(item.id) !== String(batch.id)),
      );
      toast.success("Compost batch deleted.");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-gray-900">Compost batches</h2>
          <p className="mt-1 text-xs text-gray-500">
            Follow piles while they are composting. Record a finished pile into
            stock to complete its details.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setPile({
              ...emptyPile(),
              start_date: localDate(),
              farm_id: farms.length === 1 ? String(farms[0].id) : "",
              batch_code: nextCode,
            })
          }
          disabled={farms.length === 0}
          className={primaryButton}
        >
          <Plus size={16} />
          Start compost batch
        </button>
      </div>

      {isLoading ? (
        <p className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
          <LoaderCircle className="animate-spin" size={18} />
          Loading compost batches…
        </p>
      ) : loadError ? (
        <div className="space-y-3 p-10 text-center">
          <p role="alert" className="text-sm text-red-700">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="font-semibold text-[#076935] underline"
          >
            Try again
          </button>
        </div>
      ) : batches.length === 0 ? (
        <div className="p-12 text-center">
          <Sprout className="mx-auto text-gray-300" size={30} />
          <p className="mt-3 text-sm font-semibold text-gray-700">
            No compost batches yet
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                {[
                  "Batch ID",
                  "Farm",
                  "Composting dates",
                  "Latest reading",
                  "Turned",
                  "Harvest",
                  "Status",
                ].map((label) => (
                  <th key={label} className="px-4 py-3 font-semibold">
                    {label}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {batches.map((batch) => {
                const reading = batch.logs.find(
                  (item) => item.temperature != null || item.moisture != null,
                );
                return (
                  <tr key={batch.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-gray-900">
                        {batch.batch_code}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {batch.input_name || "Not in stock yet"}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {batch.farm_name || "—"}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {formatDate(batch.start_date)}
                      {batch.end_date && ` to ${formatDate(batch.end_date)}`}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {reading
                        ? [
                            reading.temperature != null &&
                              `${Number(reading.temperature)} °C`,
                            reading.moisture != null &&
                              `${Number(reading.moisture)}% moisture`,
                          ]
                            .filter(Boolean)
                            .join(", ")
                        : "—"}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {batch.logs.filter(isTurned).length}×
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {batch.harvested_at ? (
                        <>
                          {amount(batch.harvest_quantity)} {batch.input_unit}
                          <p className="mt-1 text-xs text-gray-500">
                            {batch.harvest_quality && `${batch.harvest_quality}, `}
                            {amount(batch.remaining_quantity)} left
                          </p>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                          batch.harvested_at
                            ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                            : "bg-amber-50 text-amber-800 ring-amber-200"
                        }`}
                      >
                        {batch.harvested_at ? "Harvested" : "Composting"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setLog(todayLog());
                          setOpenId(batch.id);
                        }}
                        className="rounded-lg border border-[#076935]/20 px-3 py-2 text-xs font-bold text-[#076935] hover:bg-emerald-50"
                      >
                        {batch.harvested_at ? "View" : "Open"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pile && (
        <Modal
          open
          onClose={closePile}
          title={editingId ? "Edit compost batch" : "Start compost batch"}
          size="lg"
        >
          <form onSubmit={(event) => void savePile(event)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {!editingId && (
                <label className={labelClass}>
                  Farm *
                  <select
                    required
                    value={pile.farm_id}
                    onChange={(event) => updatePile({ farm_id: event.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select a farm</option>
                    {farms.map((farm) => (
                      <option key={farm.id} value={farm.id}>
                        {farm.farm_name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className={labelClass}>
                Compost batch number *
                <input
                  required
                  maxLength={100}
                  value={pile.batch_code}
                  onChange={(event) => updatePile({ batch_code: event.target.value })}
                  className={inputClass}
                />
              </label>
              <PileFields value={pile} onChange={updatePile} />
              <label className={`${labelClass} sm:col-span-2`}>
                Notes
                <textarea
                  rows={2}
                  value={pile.notes}
                  onChange={(event) => updatePile({ notes: event.target.value })}
                  className={inputClass}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <button type="button" onClick={closePile} className={secondaryButton}>
                Cancel
              </button>
              <button type="submit" disabled={isSaving} className={primaryButton}>
                {isSaving
                  ? "Saving…"
                  : editingId
                    ? "Save changes"
                    : "Start batch"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {openBatch && (
        <Modal
          open
          onClose={() => setOpenId(null)}
          title={`Compost batch ${openBatch.batch_code}`}
          size="xl"
        >
          <div className="space-y-5 text-sm">
            <dl className="grid gap-x-4 gap-y-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-3">
              {[
                ["Farm", openBatch.farm_name],
                ["Input", openBatch.input_name || "Not in stock yet"],
                [
                  "Composting dates",
                  `${formatDate(openBatch.start_date)}${openBatch.end_date ? ` to ${formatDate(openBatch.end_date)}` : openBatch.harvested_at ? "" : ", in progress"}`,
                ],
                [
                  "Pile (length × width × height)",
                  [openBatch.pile_length, openBatch.pile_width, openBatch.pile_height].some(
                    (side) => side != null,
                  )
                    ? `${[openBatch.pile_length, openBatch.pile_width, openBatch.pile_height].map((side) => (side == null ? "?" : Number(side))).join(" × ")} m`
                    : "",
                ],
                [
                  "Feedstock inputs",
                  openBatch.feedstocks
                    .map((item) => `${item.material} ${amount(item.quantity_kg)} kg`)
                    .join(", "),
                ],
                [
                  "Turning dates",
                  openBatch.logs
                    .filter(isTurned)
                    .map((item) => formatDate(item.log_date))
                    .reverse()
                    .join("; "),
                ],
                ["Notes", openBatch.notes],
                ...(openBatch.harvested_at
                  ? [
                      [
                        "Harvest time",
                        `${formatDate(openBatch.harvested_at)}, ${openBatch.harvested_at.slice(11, 16)}`,
                      ],
                      [
                        "Harvest quantity",
                        `${amount(openBatch.harvest_quantity)} ${openBatch.input_unit || ""} (${amount(openBatch.remaining_quantity)} left)`,
                      ],
                      [
                        "Harvest quality",
                        [openBatch.harvest_quality, openBatch.harvest_notes]
                          .filter(Boolean)
                          .join(": "),
                      ],
                    ]
                  : []),
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-gray-500">{label}</dt>
                  <dd className="mt-0.5 break-words font-medium text-gray-900">
                    {value || "—"}
                  </dd>
                </div>
              ))}
            </dl>

            {!openBatch.harvested_at && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpenId(null);
                    onHarvest(openBatch);
                  }}
                  className={primaryButton}
                >
                  Harvest and record into stock
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(openBatch)}
                  className={`${secondaryButton} inline-flex items-center gap-2`}
                >
                  <Pencil size={14} />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void deleteBatch(openBatch)}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            )}

            {!openBatch.harvested_at && (
              <form
                onSubmit={(event) => void saveLog(event)}
                className="grid gap-3 rounded-xl border border-gray-200 p-4 sm:grid-cols-3"
              >
                <h3 className="font-bold text-gray-900 sm:col-span-3">
                  Add a daily or weekly log
                </h3>
                <label className={labelClass}>
                  Date *
                  <input
                    required
                    type="date"
                    min={openBatch.start_date?.slice(0, 10)}
                    max={localDate()}
                    value={log.log_date}
                    onChange={(event) =>
                      setLog({ ...log, log_date: event.target.value })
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
                      setLog({ ...log, temperature: event.target.value })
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
                      setLog({ ...log, moisture: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Notes
                  <input
                    value={log.notes}
                    onChange={(event) =>
                      setLog({ ...log, notes: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold text-gray-800">
                  <input
                    type="checkbox"
                    checked={log.turned}
                    onChange={(event) =>
                      setLog({ ...log, turned: event.target.checked })
                    }
                    className="accent-[#076935]"
                  />
                  Pile was turned
                </label>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={
                      isSaving || (!log.temperature && !log.moisture && !log.turned)
                    }
                    className={primaryButton}
                  >
                    {isSaving ? "Saving…" : "Save log"}
                  </button>
                </div>
              </form>
            )}

            <div>
              <h3 className="font-bold text-gray-900">Logs</h3>
              {openBatch.logs.length === 0 ? (
                <p className="mt-2 text-gray-500">No logs yet.</p>
              ) : (
                <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-gray-100">
                  <table className="w-full min-w-[560px] text-left">
                    <thead className="sticky top-0 bg-gray-50 text-xs text-gray-500">
                      <tr>
                        {["Date", "Temperature", "Moisture", "Turned", "Notes", ""].map(
                          (label) => (
                            <th key={label} className="px-3 py-2 font-semibold">
                              {label}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {openBatch.logs.map((item) => (
                        <tr key={item.id}>
                          <td className="whitespace-nowrap px-3 py-2">
                            {formatDate(item.log_date)}
                          </td>
                          <td className="px-3 py-2">
                            {item.temperature == null
                              ? "—"
                              : `${Number(item.temperature)} °C`}
                          </td>
                          <td className="px-3 py-2">
                            {item.moisture == null
                              ? "—"
                              : `${Number(item.moisture)}%`}
                          </td>
                          <td className="px-3 py-2">
                            {isTurned(item) ? "Yes" : "—"}
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {item.notes || "—"}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {!openBatch.harvested_at && (
                              <button
                                type="button"
                                onClick={() => void deleteLog(item)}
                                aria-label={`Delete log of ${formatDate(item.log_date)}`}
                                className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {openBatch.harvested_at && (
              <div>
                <h3 className="font-bold text-gray-900">Dates of application</h3>
                {openBatch.application_date && (
                  <p className="mt-2 text-gray-700">
                    Recorded date: <strong>{formatDate(openBatch.application_date)}</strong>
                  </p>
                )}
                {openBatch.applications.length === 0 ? (
                  <p className="mt-2 text-gray-500">
                    No usage recorded yet. Record input usage with this batch in{" "}
                    <Link
                      to="/admin/farm/crop-planning"
                      className="font-semibold text-[#076935] underline"
                    >
                      Crop Planning
                    </Link>{" "}
                    and each application appears here.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-100">
                    {openBatch.applications.map((item) => (
                      <li key={item.id} className="px-3 py-2 text-gray-700">
                        <strong>{formatDate(item.usage_date)}</strong>:{" "}
                        {[
                          `${amount(item.quantity)} ${openBatch.input_unit || ""}`,
                          item.crop_name,
                          item.zone_name,
                          item.application_method,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
