import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  CalendarClock,
  History,
  Layers,
  LoaderCircle,
  Package,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import { apiGet, apiPost } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";
import CompostBatches from "./CompostBatches";
import { CompostFields } from "./CompostFields";
import { compostFromBatch,
  compostPayload,
  compostProblem,
  emptyCompost,
  hasCompostDetails,
} from "./compost";
import type { CompostBatch, CompostForm } from "./compost";
import {
  COMPOST_INPUT_TYPE,
  batchStockOfInput,
  batchesOfType,
  isCompostType,
  nextBatchCode,
} from "./inputBatches";
import type { BatchReceipt, InputBatchRecord } from "./inputBatches";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
}

interface FarmInputRecord {
  id: number | string;
  farm_id: number | string;
  input_name: string;
  input_type?: string | null;
  input_quantity?: number | string | null;
  input_unit?: string | null;
  supplier_name?: string | null;
  supplier_contact?: string | null;
  purchase_date?: string | null;
  expiry_date?: string | null;
  initial_stock?: number | string | null;
  current_stock?: number | string | null;
  minimum_stock?: number | string | null;
  input_cost?: number | string | null;
  input_cost_currency?: string | null;
  total_cost?: number | string | null;
  storage_location?: string | null;
}

interface FarmInputBatchRecord extends BatchReceipt {
  unit_cost?: number | string | null;
  input_cost_currency?: string | null;
  purchase_date?: string | null;
}

interface FarmInputMovementRecord {
  id: number | string;
  reference_id?: number | string | null;
  movement_type: string;
  quantity_delta: number | string;
  balance_before: number | string;
  balance_after: number | string;
  unit_cost?: number | string | null;
  total_cost?: number | string | null;
  input_cost_currency?: string | null;
  employee_name?: string | null;
  supplier_name?: string | null;
  batch_expiry_date?: string | null;
  batch_code?: string | null;
  notes?: string | null;
  created_at?: string | null;
}

interface InputForm {
  farm_id: string;
  batch_choice: string;
  batch_code: string;
  input_name: string;
  input_type: string;
  input_quantity: string;
  input_unit: string;
  supplier_name: string;
  supplier_contact: string;
  purchase_date: string;
  expiry_date: string;
  receipt_notes: string;
  minimum_stock: string;
  input_cost: string;
  input_cost_currency: string;
  storage_location: string;
}

type SummaryFilter = "all" | "low-stock" | "expiring";
type AdjustmentType = "correction" | "expired" | "damaged";

function isAdjustmentType(value: string): value is AdjustmentType {
  return value === "correction" || value === "expired" || value === "damaged";
}

/** Batch choice that registers a new batch number. */
const NEW = "new";
const inputTypes = [
  "Seeds",
  COMPOST_INPUT_TYPE,
  "Fertilizers",
  "Pesticides",
  "Herbicides",
  "Tools",
  "Other",
];
const EXPIRING_WITHIN_DAYS = 30;
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935]";

const createEmptyForm = (): InputForm => ({
  farm_id: "",
  batch_choice: "",
  batch_code: "",
  input_name: "",
  input_type: "",
  input_quantity: "",
  input_unit: "",
  supplier_name: "",
  supplier_contact: "",
  purchase_date: "",
  expiry_date: "",
  receipt_notes: "",
  minimum_stock: "0",
  input_cost: "",
  input_cost_currency: "RWF",
  storage_location: "",
});

function parseNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(value);
}

function formNumber(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function currentStock(input: FarmInputRecord): number {
  return (
    parseNumber(input.current_stock) ??
    parseNumber(input.input_quantity) ??
    0
  );
}

function isLowStock(input: FarmInputRecord): boolean {
  const minimum = parseNumber(input.minimum_stock);
  return minimum != null && currentStock(input) <= minimum;
}

function isExpiringBatch(batch: FarmInputBatchRecord): boolean {
  const days = daysUntilExpiry(batch.expiry_date);
  return (
    (parseNumber(batch.remaining_quantity) ?? 0) > 0 &&
    days != null &&
    days >= 0 &&
    days <= EXPIRING_WITHIN_DAYS
  );
}

function isExpiredBatch(batch: FarmInputBatchRecord): boolean {
  const days = daysUntilExpiry(batch.expiry_date);
  return (
    (parseNumber(batch.remaining_quantity) ?? 0) > 0 &&
    days != null &&
    days < 0
  );
}

function daysUntilExpiry(expiryDate?: string | null): number | null {
  if (!expiryDate) return null;
  const datePart = expiryDate.slice(0, 10);
  const expiry = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(expiry.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((expiry.getTime() - today.getTime()) / 86_400_000);
}

function batchValueLabel(
  batches: FarmInputBatchRecord[],
  farmInputId: number | string,
): string {
  const valueByCurrency = new Map<string, number>();
  for (const batch of batches) {
    if (
      String(batch.farm_input_id) !== String(farmInputId) ||
      (parseNumber(batch.remaining_quantity) ?? 0) <= 0
    ) {
      continue;
    }

    const currency = batch.input_cost_currency?.trim() || "RWF";
    const value =
      (parseNumber(batch.remaining_quantity) ?? 0) *
      (parseNumber(batch.unit_cost) ?? 0);
    valueByCurrency.set(currency, (valueByCurrency.get(currency) || 0) + value);
  }
  return valueByCurrency.size
    ? Array.from(valueByCurrency, ([currency, amount]) =>
        `${currency} ${formatNumber(amount)}`,
      ).join(" · ")
    : "RWF 0";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value.replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function movementLabel(type: string): string {
  const labels: Record<string, string> = {
    opening: "Opening balance",
    receipt: "Stock in",
    stock_in: "Stock in",
    usage: "Stock out",
    stock_out: "Stock out",
    adjustment: "Stock correction",
    correction: "Stock correction",
    expired: "Expired write-off",
    damaged: "Damaged write-off",
  };
  return labels[type] || type.replaceAll("_", " ");
}

export default function FarmInputsManagement() {
  usePageTitle("farm-inputs", "Farm Inputs");

  const [inputs, setInputs] = useState<FarmInputRecord[]>([]);
  const [batches, setBatches] = useState<FarmInputBatchRecord[]>([]);
  const [inputBatches, setInputBatches] = useState<InputBatchRecord[]>([]);
  const [activeTab, setActiveTab] = useState<"inventory" | "compost">(
    "inventory",
  );
  const [composts, setComposts] = useState<CompostBatch[]>([]);
  // Changes after a stock receipt, so the compost list reloads.
  const [compostVersion, setCompostVersion] = useState(0);
  const [compost, setCompost] = useState<CompostForm>(emptyCompost);
  const [batchesInput, setBatchesInput] = useState<FarmInputRecord | null>(null);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<SummaryFilter>("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [form, setForm] = useState<InputForm>(createEmptyForm);
  const [adjustingInput, setAdjustingInput] =
    useState<FarmInputRecord | null>(null);
  const [adjustmentType, setAdjustmentType] =
    useState<AdjustmentType>("correction");
  const [adjustedStock, setAdjustedStock] = useState("");
  const [adjustmentBatchId, setAdjustmentBatchId] = useState("");
  const [adjustedMinimumStock, setAdjustedMinimumStock] = useState("");
  const [adjustmentNotes, setAdjustmentNotes] = useState("");
  const [historyInput, setHistoryInput] = useState<FarmInputRecord | null>(null);
  const [movements, setMovements] = useState<FarmInputMovementRecord[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const historyRequestId = useRef(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        inputResponse,
        farmResponse,
        batchResponse,
        inputBatchResponse,
        compostResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<FarmInputRecord[]>>("/api/farm-inputs"),
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<FarmInputBatchRecord[]>>("/api/farm-input-batches"),
        apiGet<ApiResponse<InputBatchRecord[]>>("/api/input-batches"),
        apiGet<ApiResponse<CompostBatch[]>>("/api/compost-batches"),
      ]);

      if (
        !inputResponse.success ||
        !Array.isArray(inputResponse.data) ||
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !batchResponse.success ||
        !Array.isArray(batchResponse.data) ||
        !inputBatchResponse.success ||
        !Array.isArray(inputBatchResponse.data) ||
        !compostResponse.success ||
        !Array.isArray(compostResponse.data)
      ) {
        throw new Error("Farm inputs, batches, and farms could not be loaded.");
      }

      setInputs(inputResponse.data);
      setFarms(farmResponse.data);
      setBatches(batchResponse.data);
      setInputBatches(inputBatchResponse.data);
      setComposts(compostResponse.data);
    } catch (error) {
      const message = errorMessage(error);
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  /** Batches of a type, without piles still composting on another farm. */
  const availableBatches = (farmId: string, type: string) =>
    batchesOfType(inputBatches, type).filter((batch) => {
      const pile = composts.find(
        (item) => String(item.id) === String(batch.compost_batch_id),
      );
      return !pile || pile.harvested_at || String(pile.farm_id) === farmId;
    });

  const matchingInput = useMemo(() => {
    const inputName = form.input_name.trim().toLowerCase();
    if (!form.farm_id || !inputName) return null;

    return (
      inputs.find(
        (input) =>
          String(input.farm_id) === form.farm_id &&
          input.input_name.trim().toLowerCase() === inputName,
      ) || null
    );
  }, [form.farm_id, form.input_name, inputs]);
  const typeBatches = availableBatches(form.farm_id, form.input_type);
  const selectedBatch = typeBatches.find(
    (batch) => String(batch.id) === form.batch_choice,
  );
  const typedBatchCode = form.batch_code.trim().toLowerCase();
  const duplicateBatch =
    form.batch_choice === NEW && typedBatchCode
      ? batchesOfType(inputBatches, form.input_type).find(
          (batch) => batch.batch_code.trim().toLowerCase() === typedBatchCode,
        )
      : undefined;
  // Compost details can be added until a batch has them.
  const showsCompostDetails =
    isCompostType(form.input_type) &&
    (form.batch_choice === NEW ||
      Boolean(selectedBatch && !selectedBatch.compost_harvested_at));
  const isCompostHarvest = showsCompostDetails && hasCompostDetails(compost);
  const formInitialStock = matchingInput ? currentStock(matchingInput) : 0;
  const formQuantity = parseNumber(form.input_quantity) ?? 0;
  const formUnitCost = parseNumber(form.input_cost) ?? 0;
  const formCurrentStock = formInitialStock + formQuantity;
  const formTotalCost = formQuantity * formUnitCost;
  const eligibleAdjustmentBatches = adjustingInput
    ? batches.filter((batch) => {
        if (
          String(batch.farm_input_id) !== String(adjustingInput.id) ||
          (parseNumber(batch.remaining_quantity) ?? 0) <= 0
        ) {
          return false;
        }
        return adjustmentType === "expired" ? isExpiredBatch(batch) : true;
      })
    : [];
  const selectedAdjustmentBatch = eligibleAdjustmentBatches.find(
    (batch) => String(batch.id) === adjustmentBatchId,
  );

  const stats = useMemo(() => {
    const lowStockCount = inputs.filter(isLowStock).length;
    const expiringInputIds = new Set(
      batches.filter(isExpiringBatch).map((batch) => String(batch.farm_input_id)),
    );
    const valueByCurrency = new Map<string, number>();

    for (const batch of batches) {
      const remaining = parseNumber(batch.remaining_quantity) ?? 0;
      if (remaining <= 0) continue;
      const currency = batch.input_cost_currency?.trim() || "RWF";
      valueByCurrency.set(
        currency,
        (valueByCurrency.get(currency) || 0) +
          remaining * (parseNumber(batch.unit_cost) ?? 0),
      );
    }

    const totalValue = valueByCurrency.size
      ? Array.from(valueByCurrency, ([currency, amount]) =>
          `${currency} ${formatNumber(amount)}`,
        ).join(" · ")
      : "RWF 0";

    return {
      lowStockCount,
      expiringCount: expiringInputIds.size,
      totalValue,
    };
  }, [batches, inputs]);

  const filteredInputs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return inputs.filter((input) => {
      if (activeFilter === "low-stock" && !isLowStock(input)) return false;
      if (activeFilter === "expiring") {
        const hasExpiringBatch = batches.some(
          (batch) =>
            String(batch.farm_input_id) === String(input.id) &&
            isExpiringBatch(batch),
        );
        if (!hasExpiringBatch) {
          return false;
        }
      }
      if (!query) return true;

      const farmName =
        farms.find((farm) => String(farm.id) === String(input.farm_id))
          ?.farm_name || "";
      return [
        input.input_name,
        input.input_type,
        input.input_unit,
        input.supplier_name,
        farmName,
      ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [activeFilter, batches, farms, inputs, search]);

  const closeForm = () => {
    setIsFormOpen(false);
    setForm(createEmptyForm());
    setCompost(emptyCompost());
  };

  const openNewInput = () => {
    setForm(createEmptyForm());
    setIsFormOpen(true);
  };

  /** Loads the chosen batch, or prepares a new batch number. */
  const withBatch = (current: InputForm, choice: string): InputForm => {
    const updated = { ...current, batch_choice: choice, batch_code: "" };
    if (choice === NEW) {
      updated.batch_code = nextBatchCode(inputBatches, updated.input_type);
      updated.expiry_date = "";
      setCompost(emptyCompost());
      return updated;
    }
    const batch = inputBatches.find((item) => String(item.id) === choice);
    if (!batch) return updated;

    const pile = composts.find(
      (item) => String(item.id) === String(batch.compost_batch_id),
    );
    setCompost(
      pile && !pile.harvested_at ? compostFromBatch(pile) : emptyCompost(),
    );
    const name = updated.input_name.trim().toLowerCase();
    // The last receipt only describes this input if it was the same input.
    if (batch.input_name && (!name || name === batch.input_name.trim().toLowerCase())) {
      const registered = inputs.find(
        (input) =>
          String(input.farm_id) === updated.farm_id &&
          input.input_name.trim().toLowerCase() ===
            batch.input_name!.trim().toLowerCase(),
      );
      updated.input_name = batch.input_name;
      updated.input_unit = batch.input_unit || updated.input_unit;
      updated.minimum_stock = String(
        parseNumber(registered?.minimum_stock) ??
          parseNumber(updated.minimum_stock) ??
          0,
      );
      updated.supplier_name = batch.supplier_name || "";
      updated.supplier_contact = batch.supplier_contact || "";
      updated.storage_location = batch.storage_location || "";
      updated.expiry_date = batch.expiry_date?.slice(0, 10) || "";
      updated.input_cost_currency = batch.input_cost_currency || "RWF";
      if (batch.unit_cost != null) {
        updated.input_cost = String(Number(batch.unit_cost));
      }
    }
    return updated;
  };

  /** Checks which batches a type has: none, one, or several to choose from. */
  const withType = (current: InputForm, type: string): InputForm => {
    const updated = { ...current, input_type: type };
    if (!type) return { ...updated, batch_choice: "", batch_code: "" };
    const found = availableBatches(updated.farm_id, type);
    if (found.length === 0) return withBatch(updated, NEW);
    return withBatch(updated, found.length === 1 ? String(found[0].id) : "");
  };

  const updateForm = (key: keyof InputForm, value: string) => {
    if (key === "input_type") {
      setForm(withType(form, value));
      return;
    }
    if (key === "batch_choice") {
      setForm(withBatch(form, value));
      return;
    }

    let updated = { ...form, [key]: value };
    if (key === "farm_id" || key === "input_name") {
      const findInput = (farmId: string, name: string) =>
        inputs.find(
          (input) =>
            String(input.farm_id) === farmId &&
            input.input_name.trim().toLowerCase() === name.trim().toLowerCase(),
        );
      const existing = findInput(updated.farm_id, updated.input_name);
      if (existing) {
        updated = {
          ...updated,
          minimum_stock: String(parseNumber(existing.minimum_stock) ?? 0),
          input_unit: existing.input_unit || "",
          input_cost:
            existing.input_cost == null ? "" : String(existing.input_cost),
          input_cost_currency: existing.input_cost_currency || "RWF",
          supplier_name: existing.supplier_name || "",
          supplier_contact: existing.supplier_contact || "",
          storage_location: existing.storage_location || "",
        };
        if (existing.input_type && existing.input_type !== form.input_type) {
          updated = withType(updated, existing.input_type);
        }
      }
      // Piles belong to a farm, so the compost batch is chosen again.
      if (key === "farm_id" && isCompostType(updated.input_type)) {
        updated = withType(updated, updated.input_type);
      }
    }
    setForm(updated);
  };

  const openCompostHarvest = (batch: CompostBatch) => {
    setForm({
      ...createEmptyForm(),
      farm_id: String(batch.farm_id),
      input_type: COMPOST_INPUT_TYPE,
      input_unit: "kg",
      input_cost: "0",
      batch_choice: String(batch.input_batch_id),
    });
    setCompost(compostFromBatch(batch));
    setIsFormOpen(true);
  };

  const saveInput = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const quantity = formNumber(form.input_quantity);
    const unitCost = formNumber(form.input_cost);
    const minimumStock = formNumber(form.minimum_stock);
    if (quantity == null || quantity <= 0) {
      toast.error("Enter a quantity greater than zero.");
      return;
    }
    if (unitCost == null || unitCost < 0) {
      toast.error("Enter a valid unit cost.");
      return;
    }
    if (minimumStock == null || minimumStock < 0) {
      toast.error("Enter a valid minimum stock value.");
      return;
    }

    if (duplicateBatch) {
      toast.error(
        `Batch ${duplicateBatch.batch_code} already exists. Select it from the list.`,
      );
      return;
    }
    const problem = showsCompostDetails ? compostProblem(compost) : null;
    if (problem) {
      toast.error(problem);
      return;
    }

    try {
      setIsSaving(true);
      const payload = {
        input_batch_id: selectedBatch ? Number(selectedBatch.id) : null,
        batch_code: form.batch_choice === NEW ? form.batch_code.trim() : null,
        compost: showsCompostDetails ? compostPayload(compost) : null,
        farm_id: Number(form.farm_id),
        input_name: form.input_name.trim(),
        input_type: form.input_type.trim() || null,
        input_quantity: quantity,
        input_unit: form.input_unit.trim() || null,
        supplier_name: form.supplier_name.trim() || null,
        supplier_contact: form.supplier_contact.trim() || null,
        purchase_date: form.purchase_date || null,
        expiry_date: form.expiry_date || null,
        minimum_stock: minimumStock,
        input_cost: unitCost,
        input_cost_currency: form.input_cost_currency.trim() || "RWF",
        total_cost: quantity * unitCost,
        storage_location: form.storage_location.trim() || null,
        notes: form.receipt_notes.trim() || null,
      };
      const response = await apiPost<
        ApiResponse<{ input: FarmInputRecord; batch: FarmInputBatchRecord }>
      >("/api/farm-inputs/receipts", payload);
      if (!response.success || !response.data?.input || !response.data.batch) {
        throw new Error(
          response.message || "The stock receipt could not be saved.",
        );
      }

      toast.success("Stock receipt recorded successfully.");
      closeForm();
      setCompostVersion((version) => version + 1);
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const openStockAdjustment = (input: FarmInputRecord) => {
    setAdjustingInput(input);
    setAdjustedStock(String(currentStock(input)));
    setAdjustmentType("correction");
    setAdjustmentBatchId("");
    setAdjustedMinimumStock(String(parseNumber(input.minimum_stock) ?? 0));
    setAdjustmentNotes("");
    setIsAdjustOpen(true);
  };

  const closeStockAdjustment = () => {
    setIsAdjustOpen(false);
    setAdjustingInput(null);
    setAdjustmentType("correction");
    setAdjustedStock("");
    setAdjustmentBatchId("");
    setAdjustedMinimumStock("");
    setAdjustmentNotes("");
  };

  const saveStockAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adjustingInput || adjustedStock.trim() === "") return;

    const quantity = Number(adjustedStock);
    const nextMinimumStock = Number(adjustedMinimumStock);
    if (
      !Number.isFinite(quantity) ||
      quantity < 0 ||
      (adjustmentType !== "correction" && quantity <= 0) ||
      !Number.isFinite(nextMinimumStock) ||
      nextMinimumStock < 0
    ) {
      toast.error(
        adjustmentType === "correction"
          ? "Stock values must be non-negative numbers."
          : "Enter a write-off quantity greater than zero and a valid minimum stock.",
      );
      return;
    }
    if (
      adjustmentType !== "correction" &&
      !eligibleAdjustmentBatches.some(
        (batch) => String(batch.id) === adjustmentBatchId,
      )
    ) {
      toast.error("Select an available stock batch for this write-off.");
      return;
    }
    if (!adjustmentNotes.trim()) {
      toast.error("Enter a reason for this stock adjustment.");
      return;
    }

    try {
      setIsAdjusting(true);
      const response = await apiPost<ApiResponse<FarmInputRecord>>(
        `/api/farm-inputs/${adjustingInput.id}/adjustments`,
        {
          adjustment_type: adjustmentType,
          quantity,
          batch_id:
            adjustmentType === "correction" ? null : Number(adjustmentBatchId),
          minimum_stock: nextMinimumStock,
          notes: adjustmentNotes.trim() || null,
        },
      );
      if (!response.success || !response.data) {
        throw new Error(
          response.message || "The stock adjustment could not be saved.",
        );
      }

      toast.success("Stock movement recorded successfully.");
      closeStockAdjustment();
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsAdjusting(false);
    }
  };

  const openMovementHistory = async (input: FarmInputRecord) => {
    const requestId = ++historyRequestId.current;
    setHistoryInput(input);
    setMovements([]);
    setHistoryError(null);
    setIsHistoryLoading(true);
    try {
      const response = await apiGet<ApiResponse<FarmInputMovementRecord[]>>(
        `/api/farm-inputs/${input.id}/movements`,
      );
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("Stock movement history could not be loaded.");
      }
      if (requestId === historyRequestId.current) {
        setMovements(response.data);
      }
    } catch (error) {
      if (requestId === historyRequestId.current) {
        const message = errorMessage(error);
        setHistoryError(message);
        toast.error(message);
      }
    } finally {
      if (requestId === historyRequestId.current) {
        setIsHistoryLoading(false);
      }
    }
  };

  const closeMovementHistory = () => {
    historyRequestId.current += 1;
    setHistoryInput(null);
    setMovements([]);
    setHistoryError(null);
    setIsHistoryLoading(false);
  };

  const renderField = (
    key: keyof InputForm,
    label: string,
    type = "text",
    required = false,
    minimum?: string,
  ) => (
    <label className="block text-xs font-semibold text-gray-700">
      {label}
      {required && " *"}
      <input
        required={required}
        type={type}
        min={minimum ?? (type === "number" ? "0" : undefined)}
        step={type === "number" ? "any" : undefined}
        value={form[key]}
        onChange={(event) => updateForm(key, event.target.value)}
        className={inputClass}
      />
    </label>
  );

  const summaryCards = [
    {
      label: "Total inputs",
      value: String(inputs.length),
      detail: "All registered input items",
      filter: "all" as const,
      icon: Package,
      tone: "text-[#076935] bg-emerald-50",
    },
    {
      label: "Low stock",
      value: String(stats.lowStockCount),
      detail: "At or below the configured minimum stock",
      filter: "low-stock" as const,
      icon: AlertTriangle,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: "Expiring soon",
      value: String(stats.expiringCount),
      detail: "Expiry date within the next 30 days",
      filter: "expiring" as const,
      icon: CalendarClock,
      tone: "text-orange-700 bg-orange-50",
    },
    {
      label: "Total value",
      value: stats.totalValue,
      detail: "Estimated current stock value",
      filter: "all" as const,
      icon: Wallet,
      tone: "text-blue-700 bg-blue-50",
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#076935]">
            Farm management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Farm Inputs
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor inventory levels, expiry dates, and input value.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewInput}
          disabled={farms.length === 0 || isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#055028] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={17} />
          Record stock in
        </button>
      </div>

      {farms.length === 0 && !isLoading && !loadError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Create a farm in Farm Profile before adding inputs.
        </p>
      )}

      <nav aria-label="Farm input sections" className="flex gap-1 border-b border-gray-200">
        {(
          [
            ["inventory", "Input inventory"],
            ["compost", "Compost batches"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={activeTab === id ? "page" : undefined}
            onClick={() => setActiveTab(id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
              activeTab === id
                ? "border-[#076935] text-[#076935]"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === "compost" && (
        <CompostBatches
          farms={farms}
          nextCode={nextBatchCode(inputBatches, COMPOST_INPUT_TYPE)}
          onChanged={() => void loadData()}
          onHarvest={openCompostHarvest}
          key={compostVersion}
        />
      )}

      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="font-bold underline"
          >
            Try again
          </button>
        </div>
      )}

      {activeTab === "inventory" && (
      <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ label, value, detail, filter, icon: Icon, tone }) => (
          <button
            key={label}
            type="button"
            onClick={() => setActiveFilter(filter)}
            aria-pressed={
              filter !== "all" && activeFilter === filter
            }
            className={`rounded-xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              filter !== "all" && activeFilter === filter
                ? "border-[#076935] ring-2 ring-[#076935]/10"
                : "border-gray-100"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-gray-600">{label}</p>
                <p className="mt-2 break-words text-2xl font-bold text-gray-900">
                  {value}
                </p>
              </div>
              <span className={`rounded-lg p-2 ${tone}`}>
                <Icon size={19} />
              </span>
            </div>
            <p className="mt-3 text-xs text-gray-500">{detail}</p>
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">Input inventory</h2>
            <p className="mt-1 text-xs text-gray-500">
              Showing {filteredInputs.length} of {inputs.length} inputs
            </p>
          </div>
          <label className="flex w-full items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 sm:max-w-xs">
            <Search size={16} className="shrink-0 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search inputs, farms, suppliers…"
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <LoaderCircle className="animate-spin" size={18} />
            Loading farm inputs…
          </div>
        ) : filteredInputs.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="mx-auto text-gray-300" size={30} />
            <p className="mt-3 text-sm font-semibold text-gray-700">
              {inputs.length === 0 ? "No farm inputs yet" : "No matching inputs"}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {inputs.length === 0
                ? "Add an input to start tracking farm inventory."
                : "Try another search or summary card."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Input</th>
                  <th className="px-4 py-3 font-semibold">Farm</th>
                  <th className="px-4 py-3 font-semibold">Current stock</th>
                  <th className="px-4 py-3 font-semibold">Expiry</th>
                  <th className="px-4 py-3 font-semibold">Value</th>
                  <th className="px-4 py-3 font-semibold">Storage</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredInputs.map((input) => {
                  const farm = farms.find(
                    (item) => String(item.id) === String(input.farm_id),
                  );
                  const inputReceipts = batches.filter(
                    (batch) => String(batch.farm_input_id) === String(input.id),
                  );
                  const expiryBatch = inputReceipts
                    .filter(
                      (batch) =>
                        (parseNumber(batch.remaining_quantity) ?? 0) > 0 &&
                        batch.expiry_date,
                    )
                    .sort((left, right) =>
                      String(left.expiry_date).localeCompare(
                        String(right.expiry_date),
                      ),
                    )[0];
                  const daysToExpiry = daysUntilExpiry(
                    expiryBatch?.expiry_date || input.expiry_date,
                  );
                  const value = batchValueLabel(batches, input.id);

                  return (
                    <tr key={input.id} className="hover:bg-gray-50/70">
                      <td className="px-4 py-4">
                        <p className="font-semibold text-gray-900">
                          {input.input_name}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {input.input_type || "Uncategorized"}
                        </p>
                        {isLowStock(input) && (
                          <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800">
                            Low stock
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {farm?.farm_name || `Farm #${input.farm_id}`}
                      </td>
                      <td className="px-4 py-4 font-semibold text-gray-900">
                        {formatNumber(currentStock(input))}{" "}
                        <span className="font-normal text-gray-500">
                          {input.input_unit || ""}
                        </span>
                        <p className="mt-1 text-[11px] font-normal text-gray-500">
                          Minimum: {formatNumber(parseNumber(input.minimum_stock) ?? 0)}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        {daysToExpiry == null ? (
                          <span className="text-gray-400">Not set</span>
                        ) : daysToExpiry < 0 ? (
                          <span className="font-medium text-red-700">
                            Expired {Math.abs(daysToExpiry)}d ago
                          </span>
                        ) : (
                          <span
                            className={
                              daysToExpiry <= EXPIRING_WITHIN_DAYS
                                ? "font-medium text-orange-700"
                                : "text-gray-700"
                            }
                          >
                            {daysToExpiry === 0
                              ? "Today"
                              : `In ${daysToExpiry} days`}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 font-medium text-gray-800">
                        {value}
                      </td>
                      <td className="px-4 py-4 text-gray-600">
                        {input.storage_location || "—"}
                      </td>
                      <td className="px-4 py-4 text-right">
                        {batchStockOfInput(batches, input.id).length > 0 && (
                          <button
                            type="button"
                            onClick={() => setBatchesInput(input)}
                            className="mr-2 inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50"
                          >
                            <Layers size={14} />
                            Batches ({batchStockOfInput(batches, input.id).length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void openMovementHistory(input)}
                          className="mr-2 inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50"
                        >
                          <History size={14} />
                          History
                        </button>
                        <button
                          type="button"
                          onClick={() => openStockAdjustment(input)}
                          className="rounded-lg border border-[#076935]/20 px-3 py-2 text-xs font-bold text-[#076935] transition hover:bg-emerald-50"
                        >
                          Adjust stock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </>
      )}

      <Modal
        open={Boolean(batchesInput)}
        onClose={() => setBatchesInput(null)}
        title={`Batches: ${batchesInput?.input_name || ""}`}
        size="lg"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                {[
                  "Batch number",
                  "Times received",
                  "Total received",
                  "Remaining",
                  "Expiry",
                  "Last supplier",
                ].map((label) => (
                  <th key={label} className="px-3 py-3 font-semibold">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {batchStockOfInput(batches, batchesInput?.id).map((batch) => (
                <tr key={batch.id}>
                  <td className="px-3 py-3 font-semibold text-gray-900">
                    {batch.code}
                  </td>
                  <td className="px-3 py-3">{batch.receipts}</td>
                  <td className="px-3 py-3">
                    {formatNumber(batch.received)} {batchesInput?.input_unit}
                  </td>
                  <td className="px-3 py-3 font-semibold">
                    {formatNumber(batch.remaining)} {batchesInput?.input_unit}
                  </td>
                  <td className="px-3 py-3">{batch.expiry || "—"}</td>
                  <td className="px-3 py-3">{batch.supplier || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

      <Modal
        open={isFormOpen}
        onClose={closeForm}
        title="Record stock in"
        size="lg"
      >
        <form onSubmit={saveInput} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-gray-700">
              Farm *
              <select
                required
                value={form.farm_id}
                onChange={(event) => updateForm("farm_id", event.target.value)}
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
            {renderField("input_name", "Input name", "text", true)}
            <label className="block text-xs font-semibold text-gray-700">
              Input type *
              <select
                required
                value={form.input_type}
                onChange={(event) =>
                  updateForm("input_type", event.target.value)
                }
                className={inputClass}
              >
                <option value="">Select an input type</option>
                <option value="Seeds">Seeds/Seedlings</option>
                 <option value="Organic manure/compost">Organic manure/compost</option>
                <option value="Fertilizers">Fertilizers</option>
                <option value="Pesticides">Pesticides</option>
                <option value="Herbicides">Herbicides</option>
               
                <option value="Tools">Tools</option>
                <option value="Other">Other</option>
                {form.input_type && !inputTypes.includes(form.input_type) && (
                  <option value={form.input_type}>{form.input_type}</option>
                )}
              </select>
            </label>
            {form.input_type && (
              <>
                <label className="block text-xs font-semibold text-gray-700">
                  Batch number *
                  <select
                    required
                    value={form.batch_choice}
                    onChange={(event) =>
                      updateForm("batch_choice", event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">
                      Select a batch number ({typeBatches.length} found)
                    </option>
                    {typeBatches.map((batch) => (
                      <option key={batch.id} value={String(batch.id)}>
                        {batch.batch_code}
                        {batch.input_name
                          ? ` · ${batch.input_name}`
                          : batch.compost_batch_id
                            ? " · composting"
                            : ""}
                      </option>
                    ))}
                    <option value={NEW}>+ Create a new batch number</option>
                  </select>
                  {selectedBatch && (
                    <span className="mt-1 block font-normal text-gray-500">
                      {Number(selectedBatch.receipt_count) > 0
                        ? `Recorded ${selectedBatch.receipt_count} ${Number(selectedBatch.receipt_count) === 1 ? "time" : "times"} before`
                        : "Not in stock yet"}
                    </span>
                  )}
                </label>
                {form.batch_choice === NEW && (
                  <label className="block text-xs font-semibold text-gray-700">
                    New batch number *
                    <input
                      required
                      maxLength={100}
                      value={form.batch_code}
                      onChange={(event) =>
                        updateForm("batch_code", event.target.value)
                      }
                      className={inputClass}
                    />
                    <span
                      className={`mt-1 block font-normal ${duplicateBatch ? "text-red-700" : "text-gray-500"}`}
                    >
                      {duplicateBatch
                        ? "This number already exists. Select it from the list."
                        : "Created for you. Change it if the package has its own number."}
                    </span>
                  </label>
                )}
              </>
            )}
            {showsCompostDetails && (
              <CompostFields
                value={compost}
                onChange={(changes) =>
                  setCompost((current) => ({ ...current, ...changes }))
                }
              />
            )}
            {renderField(
              "input_quantity",
              isCompostHarvest ? "Harvest quantity" : "Quantity received",
              "number",
              true,
              "0.01",
            )}
            {renderField("input_unit", "Unit")}
            <label className="block text-xs font-semibold text-gray-700">
              Starting stock
              <input
                type="number"
                min="0"
                step="any"
                readOnly
                value={formInitialStock}
                className={`${inputClass} bg-gray-50`}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Current stock after receipt
              <input
                type="number"
                min="0"
                step="any"
                readOnly
                value={formCurrentStock}
                className={`${inputClass} bg-gray-50`}
              />
            </label>
            {renderField("minimum_stock", "Minimum stock alert", "number", true)}
            {renderField("input_cost", "Unit cost", "number", true)}
            {renderField("input_cost_currency", "Currency")}
            <label className="block text-xs font-semibold text-gray-700">
              Total purchase cost (automatic)
              <input
                type="number"
                min="0"
                step="any"
                readOnly
                value={formTotalCost.toFixed(2)}
                className={`${inputClass} bg-gray-50`}
              />
            </label>
            {renderField("supplier_name", "Supplier")}
            {renderField("supplier_contact", "Supplier contact")}
            {!isCompostHarvest &&
              renderField("purchase_date", "Purchase date", "date")}
            {renderField("expiry_date", "Expiry date", "date")}
            {renderField("storage_location", "Storage location")}
            <label className="block text-xs font-semibold text-gray-700 sm:col-span-2">
              Receipt notes
              <textarea
                rows={3}
                value={form.receipt_notes}
                onChange={(event) =>
                  updateForm("receipt_notes", event.target.value)
                }
                className={inputClass}
              />
            </label>
          </div>
          <p className="text-xs text-gray-500">
            {matchingInput
              ? "This farm already has this input. Its current stock is used as the starting stock, and the received quantity is added."
              : "For a new farm input, starting stock is zero and current stock equals the quantity received."}
          </p>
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
              {isSaving ? "Saving…" : "Record stock in"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={isAdjustOpen}
        onClose={closeStockAdjustment}
        title={
          adjustingInput
            ? `Record stock adjustment: ${adjustingInput.input_name}`
            : "Record stock adjustment"
        }
        size="md"
      >
        {adjustingInput && (
          <form onSubmit={saveStockAdjustment} className="space-y-5">
            <label className="block text-xs font-semibold text-gray-700">
              Movement reason
              <select
                value={adjustmentType}
                onChange={(event) => {
                  const type = event.target.value;
                  if (!isAdjustmentType(type)) return;
                  setAdjustmentType(type);
                  setAdjustedStock(
                    type === "correction"
                      ? String(currentStock(adjustingInput))
                      : "",
                  );
                  setAdjustmentBatchId("");
                }}
                className={inputClass}
              >
                <option value="correction">Stock count correction</option>
                <option value="expired">Expired stock write-off</option>
                <option value="damaged">Damaged stock write-off</option>
              </select>
            </label>
            <p className="text-sm text-gray-600">
              {adjustmentType === "correction"
                ? `Enter the physical stock count${
                    adjustingInput.input_unit
                      ? ` in ${adjustingInput.input_unit}`
                      : ""
                  }.`
                : "Write-offs are linked to a batch and reduce its remaining quantity."}
            </p>
            
            {adjustmentType !== "correction" && (
              <label className="block text-xs font-semibold text-gray-700">
                Stock batch
                <select
                  required
                  value={adjustmentBatchId}
                  onChange={(event) => setAdjustmentBatchId(event.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {adjustmentType === "expired"
                      ? "Select an expired batch"
                      : "Select the damaged batch"}
                  </option>
                  {eligibleAdjustmentBatches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.batch_code
                        ? `${batch.batch_code} (receipt #${batch.id})`
                        : `Receipt #${batch.id}`}{" "}
                      ·{" "}
                      {formatNumber(
                        parseNumber(batch.remaining_quantity) ?? 0,
                      )}{" "}
                      {adjustingInput.input_unit || "units"}
                      {batch.expiry_date
                        ? ` · expires ${batch.expiry_date.slice(0, 10)}`
                        : ""}
                    </option>
                  ))}
                </select>
                {eligibleAdjustmentBatches.length === 0 && (
                  <span className="mt-1 block font-normal text-amber-700">
                    {adjustmentType === "expired"
                      ? "No expired stock batches have remaining quantity."
                      : "No stock batches have remaining quantity."}
                  </span>
                )}
              </label>
            )}
            <label className="block text-xs font-semibold text-gray-700">
              {adjustmentType === "correction"
                ? "Counted stock on hand"
                : "Quantity to write off"}
              <input
                type="number"
                min={adjustmentType === "correction" ? "0" : "0.01"}
                max={
                  adjustmentType === "correction"
                    ? undefined
                    : selectedAdjustmentBatch?.remaining_quantity
                }
                step="0.01"
                required
                autoFocus
                value={adjustedStock}
                onChange={(event) => setAdjustedStock(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Minimum stock alert
              <input
                type="number"
                min="0"
                step="any"
                required
                value={adjustedMinimumStock}
                onChange={(event) =>
                  setAdjustedMinimumStock(event.target.value)
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Reason / notes *
              <textarea
                rows={3}
                required
                value={adjustmentNotes}
                onChange={(event) => setAdjustmentNotes(event.target.value)}
                className={inputClass}
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={closeStockAdjustment}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isAdjusting ||
                  (adjustmentType !== "correction" &&
                    (!selectedAdjustmentBatch ||
                      eligibleAdjustmentBatches.length === 0))
                }
                className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:opacity-60"
              >
                {isAdjusting && (
                  <LoaderCircle className="animate-spin" size={15} />
                )}
                {isAdjusting ? "Saving…" : "Save adjustment"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(historyInput)}
        onClose={closeMovementHistory}
        title={
          historyInput
            ? `Stock history: ${historyInput.input_name}`
            : "Stock history"
        }
        size="lg"
      >
        {isHistoryLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500">
            <LoaderCircle className="animate-spin" size={18} />
            Loading stock history…
          </div>
        ) : historyError ? (
          <div className="space-y-3 py-8 text-center">
            <p role="alert" className="text-sm text-red-700">
              {historyError}
            </p>
            {historyInput && (
              <button
                type="button"
                onClick={() => void openMovementHistory(historyInput)}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Try again
              </button>
            )}
          </div>
        ) : movements.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No stock movements recorded for this input.
          </p>
        ) : (
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="sticky top-0 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Movement</th>
                  <th className="px-3 py-3 font-semibold">Quantity</th>
                  <th className="px-3 py-3 font-semibold">Balance after</th>
                  <th className="px-3 py-3 font-semibold">Cost</th>
                  <th className="px-3 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {movements.map((movement) => {
                  const delta = parseNumber(movement.quantity_delta) ?? 0;
                  const currency =
                    movement.input_cost_currency?.trim() || "RWF";
                  const totalCost = parseNumber(movement.total_cost);
                  return (
                    <tr key={movement.id}>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600">
                        {formatDateTime(movement.created_at)}
                      </td>
                      <td className="px-3 py-3 font-medium text-gray-800">
                        {movementLabel(movement.movement_type)}
                      </td>
                      <td
                        className={`px-3 py-3 font-semibold ${
                          delta < 0 ? "text-red-700" : "text-emerald-700"
                        }`}
                      >
                        {delta > 0 ? "+" : ""}
                        {formatNumber(delta)}
                        {historyInput?.input_unit
                          ? ` ${historyInput.input_unit}`
                          : ""}
                      </td>
                      <td className="px-3 py-3 text-gray-700">
                        {formatNumber(
                          parseNumber(movement.balance_after) ?? 0,
                        )}
                      </td>
                      <td className="px-3 py-3 text-gray-700">
                        {totalCost == null
                          ? "—"
                          : `${currency} ${formatNumber(totalCost)}`}
                      </td>
                      <td className="max-w-[240px] px-3 py-3 text-gray-600">
                        {movement.employee_name && (
                          <p>{movement.employee_name}</p>
                        )}
                        {movement.supplier_name && (
                          <p>Supplier: {movement.supplier_name}</p>
                        )}
                        {movement.batch_code && (
                          <p>Batch: {movement.batch_code}</p>
                        )}
                        {movement.batch_expiry_date && (
                          <p>
                            Batch expiry: {movement.batch_expiry_date.slice(0, 10)}
                          </p>
                        )}
                        {movement.reference_id && (
                          <p>Usage record #{movement.reference_id}</p>
                        )}
                        {movement.notes && (
                          <p className="mt-1 whitespace-pre-wrap text-xs">
                            {movement.notes}
                          </p>
                        )}
                        {!movement.employee_name &&
                          !movement.supplier_name &&
                          !movement.batch_code &&
                          !movement.batch_expiry_date &&
                          !movement.reference_id &&
                          !movement.notes &&
                          "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
