import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  LoaderCircle,
  MessageSquareText,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import { apiDelete, apiGet, apiPost, apiPut } from "../../../api/client";
import { inputClass } from "./saleDetails";
import type { HarvestSaleRecord } from "./HarvestDeliveriesModal";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface HarvestRecord {
  id: number | string;
  crop_plan_id: number | string;
  harvest_date: string;
  harvest_unit?: string | null;
  yield_unit?: string | null;
}

interface CropPlanRecord {
  id: number | string;
  crop_name: string;
  crop_variety?: string | null;
}

interface FarmCustomerRecord {
  id: number | string;
  full_name: string;
}

interface CustomerRecord {
  id: number | string;
  first_name: string;
  last_name: string;
}

interface RecallRecord {
  id: number | string;
  variety: string;
  delivery_date: string;
  delivery_time: string;
  reason: string;
  recalled_quantity: number | string;
  replaced_quantity: number | string;
  written_off_quantity?: number | string | null;
  action_taken: string;
  refund_amount?: number | string | null;
}

interface FeedbackRecord {
  id: number | string;
  harvest_id: number | string;
  farm_revenue_id?: number | string | null;
  feedback_date: string;
  feedback: string;
  harvest_date: string;
  harvest_unit?: string | null;
  yield_unit?: string | null;
  crop_name?: string | null;
  crop_variety?: string | null;
  farm_name?: string | null;
  zone_name?: string | null;
  customer_name?: string | null;
  recall: RecallRecord | null;
}

type Settlement = "" | "refund" | "replacement" | "both";

interface RecallForm {
  settlement: Settlement;
  replaced_quantity: string;
  variety: string;
  delivery_date: string;
  delivery_time: string;
  reason: string;
  recalled_quantity: string;
  action_taken: string;
}

interface FeedbackForm {
  harvest_id: string;
  farm_revenue_id: string;
  feedback_date: string;
  feedback: string;
  has_recall: boolean;
  recall: RecallForm;
}

const labelClass = "block text-xs font-semibold text-gray-700";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function todayDate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${String(today.getDate()).padStart(2, "0")}`;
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

function formatRwf(value?: number | string | null): string {
  return `RWF ${(Number(value) || 0).toLocaleString()}`;
}

/** Quantity replaced with good stock; the rest is refunded or credited. */
function replacedQuantity(recall: RecallForm): number {
  if (recall.settlement === "replacement") {
    return Number(recall.recalled_quantity) || 0;
  }
  return recall.settlement === "both"
    ? Number(recall.replaced_quantity) || 0
    : 0;
}

function settlementOf(recall: RecallRecord | null): Settlement {
  if (!recall) return "";
  const replaced = Number(recall.replaced_quantity);
  if (replaced <= 0) return "refund";
  return replaced >= Number(recall.recalled_quantity) ? "replacement" : "both";
}

function emptyForm(): FeedbackForm {
  return {
    harvest_id: "",
    farm_revenue_id: "",
    feedback_date: todayDate(),
    feedback: "",
    has_recall: false,
    recall: {
      settlement: "",
      replaced_quantity: "",
      variety: "",
      delivery_date: "",
      delivery_time: "",
      reason: "",
      recalled_quantity: "",
      action_taken: "",
    },
  };
}

export default function HarvestFeedback() {
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [sales, setSales] = useState<HarvestSaleRecord[]>([]);
  const [farmCustomers, setFarmCustomers] = useState<FarmCustomerRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [recallsOnly, setRecallsOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<FeedbackForm | null>(null);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        feedbackResponse,
        harvestResponse,
        planResponse,
        saleResponse,
        farmCustomerResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<FeedbackRecord[]>>("/api/harvest-feedback"),
        apiGet<ApiResponse<HarvestRecord[]>>("/api/harvests"),
        apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
        apiGet<ApiResponse<HarvestSaleRecord[]>>("/api/farm-revenues"),
        apiGet<ApiResponse<FarmCustomerRecord[]>>("/api/farm-customers"),
      ]);
      if (
        !Array.isArray(feedbackResponse.data) ||
        !Array.isArray(harvestResponse.data) ||
        !Array.isArray(planResponse.data) ||
        !Array.isArray(saleResponse.data) ||
        !Array.isArray(farmCustomerResponse.data)
      ) {
        throw new Error("Harvest feedback could not be loaded.");
      }
      setFeedback(feedbackResponse.data);
      setHarvests(harvestResponse.data);
      setCropPlans(planResponse.data);
      setSales(saleResponse.data);
      setFarmCustomers(farmCustomerResponse.data);
    } catch (error) {
      const message = errorMessage(error);
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }

    // Registered customers only add names, so feedback works without them.
    try {
      const response =
        await apiGet<ApiResponse<CustomerRecord[]>>("/api/customers");
      setCustomers(Array.isArray(response.data) ? response.data : []);
    } catch {
      setCustomers([]);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const planById = useMemo(
    () => new Map(cropPlans.map((plan) => [String(plan.id), plan])),
    [cropPlans],
  );
  const harvestById = useMemo(
    () => new Map(harvests.map((harvest) => [String(harvest.id), harvest])),
    [harvests],
  );
  const customerName = (sale: HarvestSaleRecord): string => {
    if (sale.farm_customer_id) {
      return (
        farmCustomers.find(
          (item) => String(item.id) === String(sale.farm_customer_id),
        )?.full_name || "Farm customer"
      );
    }
    const customer = customers.find(
      (item) => String(item.id) === String(sale.customer_id),
    );
    return customer
      ? `${customer.first_name} ${customer.last_name}`.trim()
      : "Registered customer";
  };

  const recallCount = feedback.filter((item) => item.recall).length;
  const visibleFeedback = recallsOnly
    ? feedback.filter((item) => item.recall)
    : feedback;
  const harvestSales = form
    ? sales.filter(
        (sale) =>
          String(sale.harvest_id) === form.harvest_id &&
          (sale.farm_customer_id || sale.customer_id),
      )
    : [];
  const selectedSale = harvestSales.find(
    (sale) => String(sale.id) === form?.farm_revenue_id,
  );
  const selectedHarvest = form ? harvestById.get(form.harvest_id) : undefined;
  const unit =
    selectedHarvest?.harvest_unit || selectedHarvest?.yield_unit || "";
  // Replaced goods are still with the customer, so only refunds lower the limit.
  const alreadyRefunded = feedback.reduce(
    (total, item) =>
      item.recall &&
      String(item.farm_revenue_id) === form?.farm_revenue_id &&
      String(item.id) !== String(editingId)
        ? total +
          Number(item.recall.recalled_quantity) -
          Number(item.recall.replaced_quantity)
        : total,
    0,
  );
  const recallLimit = selectedSale
    ? Math.max(
        0,
        Number((Number(selectedSale.quantity_sold) - alreadyRefunded).toFixed(3)),
      )
    : 0;

  const recalled = Number(form?.recall.recalled_quantity) || 0;
  const replaced = form ? replacedQuantity(form.recall) : 0;
  const refunded = Number(Math.max(0, recalled - replaced).toFixed(3));
  const writtenOff = Number(
    feedback.find((item) => String(item.id) === String(editingId))?.recall
      ?.written_off_quantity ?? 0,
  );

  const updateForm = (changes: Partial<FeedbackForm>) =>
    setForm((current) => (current ? { ...current, ...changes } : current));
  const updateRecall = (changes: Partial<RecallForm>) =>
    setForm((current) =>
      current
        ? { ...current, recall: { ...current.recall, ...changes } }
        : current,
    );

  const selectHarvest = (harvestId: string) => {
    const plan = planById.get(
      String(harvestById.get(harvestId)?.crop_plan_id ?? ""),
    );
    updateForm({ harvest_id: harvestId, farm_revenue_id: "" });
    updateRecall({
      variety: plan?.crop_variety || "",
      delivery_date: "",
      delivery_time: "",
    });
  };

  const selectSale = (saleId: string) => {
    const sale = harvestSales.find((item) => String(item.id) === saleId);
    updateForm({ farm_revenue_id: saleId });
    updateRecall({
      delivery_date: sale?.delivery_date?.slice(0, 10) || "",
      delivery_time: sale?.delivery_time?.slice(0, 5) || "",
    });
  };

  const openNew = (withRecall: boolean) => {
    setEditingId(null);
    setForm({ ...emptyForm(), has_recall: withRecall });
  };

  const openEdit = (item: FeedbackRecord, withRecall = false) => {
    const sale = sales.find(
      (record) => String(record.id) === String(item.farm_revenue_id),
    );
    setEditingId(item.id);
    setForm({
      harvest_id: String(item.harvest_id),
      farm_revenue_id: item.farm_revenue_id ? String(item.farm_revenue_id) : "",
      feedback_date: item.feedback_date.slice(0, 10),
      feedback: item.feedback,
      has_recall: withRecall || item.recall !== null,
      recall: {
        settlement: settlementOf(item.recall),
        replaced_quantity: item.recall
          ? String(Number(item.recall.replaced_quantity))
          : "",
        variety: item.recall?.variety || item.crop_variety || "",
        delivery_date: (
          item.recall?.delivery_date ||
          sale?.delivery_date ||
          ""
        ).slice(0, 10),
        delivery_time: (
          item.recall?.delivery_time ||
          sale?.delivery_time ||
          ""
        ).slice(0, 5),
        reason: item.recall?.reason || "",
        recalled_quantity: item.recall
          ? String(Number(item.recall.recalled_quantity))
          : "",
        action_taken: item.recall?.action_taken || "",
      },
    });
  };

  const closeForm = () => {
    setForm(null);
    setEditingId(null);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    setIsSaving(true);
    try {
      const payload = {
        harvest_id: Number(form.harvest_id),
        farm_revenue_id: form.farm_revenue_id
          ? Number(form.farm_revenue_id)
          : null,
        feedback_date: form.feedback_date,
        feedback: form.feedback.trim(),
        recall: form.has_recall
          ? {
              variety: form.recall.variety,
              delivery_date: form.recall.delivery_date,
              delivery_time: form.recall.delivery_time,
              reason: form.recall.reason,
              action_taken: form.recall.action_taken,
              recalled_quantity: Number(form.recall.recalled_quantity),
              replaced_quantity: replacedQuantity(form.recall),
            }
          : null,
      };
      const response = editingId
        ? await apiPut<ApiResponse<FeedbackRecord>>(
            `/api/harvest-feedback/${editingId}`,
            payload,
          )
        : await apiPost<ApiResponse<FeedbackRecord>>(
            "/api/harvest-feedback",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(response.message || "Feedback could not be saved.");
      }
      toast.success(
        form.has_recall ? "Harvest recall saved." : "Harvest feedback saved.",
      );
      closeForm();
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (item: FeedbackRecord) => {
    if (
      !window.confirm(
        item.recall
          ? "Delete this feedback and its recall? Its faulty stock is removed, and any refund or replacement is undone. This cannot be undone."
          : "Delete this feedback? This cannot be undone.",
      )
    ) {
      return;
    }
    try {
      await apiDelete<ApiResponse<never>>(`/api/harvest-feedback/${item.id}`);
      setFeedback((current) =>
        current.filter((record) => String(record.id) !== String(item.id)),
      );
      toast.success("Harvest feedback deleted.");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-gray-900">Harvest feedback</h2>
          <p className="mt-1 text-xs text-gray-500">
            {isLoading
              ? "Loading…"
              : `${feedback.length} feedback · ${recallCount} ${recallCount === 1 ? "recall" : "recalls"}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={recallsOnly}
              onChange={(event) => setRecallsOnly(event.target.checked)}
              className="accent-[#076935]"
            />
            Recalls only
          </label>
          <button
            type="button"
            onClick={() => openNew(true)}
            disabled={isLoading || harvests.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-[#076935] px-3 py-2 text-sm font-semibold text-[#076935] hover:bg-emerald-50 disabled:opacity-50"
          >
            <RotateCcw size={15} />
            Record recall
          </button>
          <button
            type="button"
            onClick={() => openNew(false)}
            disabled={isLoading || harvests.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-3 py-2 text-sm font-bold text-white hover:bg-[#055028] disabled:opacity-50"
          >
            <Plus size={15} />
            Add feedback
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
          <LoaderCircle className="animate-spin" size={18} />
          Loading harvest feedback…
        </div>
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
      ) : visibleFeedback.length === 0 ? (
        <div className="p-12 text-center">
          <MessageSquareText className="mx-auto text-gray-300" size={32} />
          <p className="mt-3 text-sm font-semibold text-gray-700">
            {recallsOnly ? "No recalls recorded" : "No harvest feedback yet"}
          </p>
          {harvests.length === 0 && (
            <p className="mt-1 text-sm text-gray-500">
              Record a harvest before adding feedback.
            </p>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {visibleFeedback.map((item) => (
            <li key={item.id} className="p-4 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900">
                    {item.crop_name || "Crop plan unavailable"}
                    {item.crop_variety && (
                      <span className="font-normal text-gray-500">
                        {" "}
                        · {item.crop_variety}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {[
                      item.customer_name || "No customer",
                      item.farm_name,
                      `Harvested ${formatDate(item.harvest_date)}`,
                      `Feedback ${formatDate(item.feedback_date)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {!item.recall && (
                    <button
                      type="button"
                      onClick={() => openEdit(item, true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      <RotateCcw size={13} />
                      Add recall
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label="Edit feedback"
                    className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-[#076935]"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(item)}
                    aria-label="Delete feedback"
                    className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-gray-700">
                {item.feedback}
              </p>
              {item.recall && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50/60 p-3">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-red-800">
                    Harvest recall
                    <span className="rounded-full bg-red-600 px-2 py-0.5 text-white">
                      Returned to stock as faulty
                    </span>
                  </p>
                  <dl className="mt-2 grid gap-x-4 gap-y-2 sm:grid-cols-3">
                    {[
                      ["Recalled by", item.customer_name],
                      ["Variety", item.recall.variety],
                      [
                        "Recalled quantity",
                        `${Number(item.recall.recalled_quantity).toLocaleString()} ${item.harvest_unit || item.yield_unit || ""}`,
                      ],
                      [
                        "Delivered",
                        `${formatDate(item.recall.delivery_date)}, ${item.recall.delivery_time.slice(0, 5)}`,
                      ],
                      ["Reason", item.recall.reason],
                      ["Action taken", item.recall.action_taken],
                      [
                        "Replaced from good stock",
                        `${Number(item.recall.replaced_quantity).toLocaleString()} ${item.harvest_unit || item.yield_unit || ""}`,
                      ],
                      [
                        "Revenue reduced by",
                        formatRwf(item.recall.refund_amount),
                      ],
                      [
                        "Written off",
                        `${Number(item.recall.written_off_quantity).toLocaleString()} ${item.harvest_unit || item.yield_unit || ""}`,
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs text-gray-500">{label}</dt>
                        <dd className="whitespace-pre-wrap break-words text-gray-800">
                          {value || "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {form && (
        <Modal
          open
          onClose={closeForm}
          title={editingId ? "Edit harvest feedback" : "Add harvest feedback"}
          size="lg"
        >
          <form onSubmit={(event) => void save(event)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Harvest *
                <select
                  required
                  value={form.harvest_id}
                  onChange={(event) => selectHarvest(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select harvest…</option>
                  {harvests.map((harvest) => {
                    const plan = planById.get(String(harvest.crop_plan_id));
                    return (
                      <option key={harvest.id} value={String(harvest.id)}>
                        {plan?.crop_name || "Crop"}
                        {plan?.crop_variety ? ` (${plan.crop_variety})` : ""} ·{" "}
                        {formatDate(harvest.harvest_date)}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className={labelClass}>
                Customer{form.has_recall ? " who recalled the harvest *" : ""}
                <select
                  required={form.has_recall}
                  disabled={!form.harvest_id || harvestSales.length === 0}
                  value={form.farm_revenue_id}
                  onChange={(event) => selectSale(event.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {form.harvest_id && harvestSales.length === 0
                      ? "No customers bought from this harvest"
                      : "Select customer…"}
                  </option>
                  {harvestSales.map((sale) => (
                    <option key={sale.id} value={String(sale.id)}>
                      {customerName(sale)} ·{" "}
                      {Number(sale.quantity_sold).toLocaleString()} {unit}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Feedback date *
                <input
                  type="date"
                  required
                  value={form.feedback_date}
                  onChange={(event) =>
                    updateForm({ feedback_date: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                Feedback *
                <textarea
                  required
                  rows={3}
                  value={form.feedback}
                  onChange={(event) =>
                    updateForm({ feedback: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-gray-800 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.has_recall}
                  onChange={(event) =>
                    updateForm({ has_recall: event.target.checked })
                  }
                  className="accent-[#076935]"
                />
                The customer recalled this harvest
              </label>
              {form.has_recall && (
                <fieldset className="grid gap-4 rounded-lg border border-red-200 p-3 sm:col-span-2 sm:grid-cols-2">
                  <legend className="px-1 text-xs font-bold text-red-800">
                    Harvest recall
                  </legend>
                  {form.harvest_id && harvestSales.length === 0 && (
                    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 sm:col-span-2">
                      A recall needs a customer who bought from this harvest.
                      Record the sale in Farm Finances first.
                    </p>
                  )}
                  <label className={labelClass}>
                    Variety *
                    <input
                      required
                      maxLength={255}
                      value={form.recall.variety}
                      onChange={(event) =>
                        updateRecall({ variety: event.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    Recalled quantity{unit ? ` (${unit})` : ""} *
                    <input
                      required
                      type="number"
                      min={writtenOff || "0.001"}
                      step="0.001"
                      max={selectedSale ? recallLimit : undefined}
                      value={form.recall.recalled_quantity}
                      onChange={(event) =>
                        updateRecall({ recalled_quantity: event.target.value })
                      }
                      className={inputClass}
                    />
                    {selectedSale && (
                      <span className="mt-1 block font-normal text-gray-500">
                        Up to {recallLimit.toLocaleString()} {unit} can be
                        recalled
                      </span>
                    )}
                  </label>
                  <label className={labelClass}>
                    Date of delivery *
                    <input
                      required
                      type="date"
                      min={selectedHarvest?.harvest_date.slice(0, 10)}
                      value={form.recall.delivery_date}
                      onChange={(event) =>
                        updateRecall({ delivery_date: event.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    Time of delivery *
                    <input
                      required
                      type="time"
                      value={form.recall.delivery_time}
                      onChange={(event) =>
                        updateRecall({ delivery_time: event.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    How was it settled? *
                    <select
                      required
                      value={form.recall.settlement}
                      onChange={(event) =>
                        updateRecall({
                          settlement: event.target.value as Settlement,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="">Select…</option>
                      <option value="refund">Refund or credit</option>
                      <option value="replacement">Replacement</option>
                      <option value="both">Part refund, part replacement</option>
                    </select>
                  </label>
                  {form.recall.settlement === "both" && (
                    <label className={labelClass}>
                      Quantity replaced{unit ? ` (${unit})` : ""} *
                      <input
                        required
                        type="number"
                        min="0.001"
                        step="0.001"
                        max={recalled || undefined}
                        value={form.recall.replaced_quantity}
                        onChange={(event) =>
                          updateRecall({ replaced_quantity: event.target.value })
                        }
                        className={inputClass}
                      />
                      <span className="mt-1 block font-normal text-gray-500">
                        Refunded or credited: {refunded.toLocaleString()} {unit}
                      </span>
                    </label>
                  )}
                  <label className={`${labelClass} sm:col-span-2`}>
                    Reason for recall *
                    <textarea
                      required
                      rows={2}
                      value={form.recall.reason}
                      onChange={(event) =>
                        updateRecall({ reason: event.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className={`${labelClass} sm:col-span-2`}>
                    Action taken *
                    <textarea
                      required
                      rows={2}
                      value={form.recall.action_taken}
                      onChange={(event) =>
                        updateRecall({ action_taken: event.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  {selectedSale && recalled > 0 && form.recall.settlement && (
                    <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">
                      <p>When saved:</p>
                      <ul className="mt-1 list-disc pl-5">
                        <li>
                          {recalled.toLocaleString()} {unit} is in stock as faulty
                          {writtenOff > 0 &&
                            `, less ${writtenOff.toLocaleString()} already written off`}
                        </li>
                        {replaced > 0 && (
                          <li>
                            {replaced.toLocaleString()} {unit} is taken from this
                            harvest&apos;s good stock
                          </li>
                        )}
                        <li>
                          {refunded > 0
                            ? `Revenue is reduced by ${formatRwf(refunded * Number(selectedSale.unit_price))}`
                            : "Revenue does not change"}
                        </li>
                      </ul>
                    </div>
                  )}
                </fieldset>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:opacity-60"
              >
                {isSaving && <LoaderCircle className="animate-spin" size={15} />}
                {isSaving
                  ? "Saving…"
                  : form.has_recall
                    ? "Save recall"
                    : "Save feedback"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
