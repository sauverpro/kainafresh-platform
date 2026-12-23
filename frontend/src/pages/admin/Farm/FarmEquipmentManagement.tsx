import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CirclePlus,
  ClipboardCheck,
  LoaderCircle,
  Pencil,
  Settings,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut } from "../../../api/client";
import Modal from "../../../components/ui/Modal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../components/ui/dropdown-menu";
import { usePageTitle } from "../../../hooks/usePageTitle";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
}

interface EquipmentRecord {
  id: number | string;
  farm_id: number | string;
  equipment_name: string;
  equipment_type?: string | null;
  equipment_brand?: string | null;
  equipment_model?: string | null;
  equipment_serial_number?: string | null;
  equipment_purchase_date?: string | null;
  unit_cost?: number | string | null;
  quantity?: number | string | null;
  total_cost?: number | string | null;
  equipment_condition?: string | null;
  current_value?: number | string | null;
  equipment_location?: string | null;
  depreciation_rate?: number | string | null;
}

interface MaintenanceRecord {
  id: number | string;
  farm_id: number | string;
  farm_equipment_id: number | string;
  maintenance_type: string;
  maintenance_date: string;
  maintenance_cost?: number | string | null;
  maintenance_notes?: string | null;
  status?: string | null;
  completion_date?: string | null;
  completion_notes?: string | null;
  completed_by?: string | null;
}

interface EquipmentForm {
  farm_id: string;
  equipment_name: string;
  equipment_type: string;
  equipment_brand: string;
  equipment_model: string;
  equipment_serial_number: string;
  equipment_purchase_date: string;
  unit_cost: string;
  quantity: string;
  equipment_condition: string;
  current_value: string;
  equipment_location: string;
  depreciation_rate: string;
}

interface MaintenanceForm {
  farm_id: string;
  farm_equipment_id: string;
  maintenance_type: string;
  maintenance_date: string;
  maintenance_cost: string;
  maintenance_notes: string;
  status: string;
}

interface CompletionForm {
  completion_date: string;
  completed_by: string;
  completion_notes: string;
}

type ActiveTab = "inventory" | "maintenance";
type SelectionMode = "schedule" | "complete";
type EquipmentSortMode =
  | "name_asc"
  | "name_desc"
  | "purchase_newest"
  | "purchase_oldest"
  | "value_high"
  | "value_low";
type MaintenanceSortMode =
  | "date_soonest"
  | "date_latest"
  | "equipment_asc"
  | "equipment_desc"
  | "status_asc"
  | "status_desc";

const equipmentTypeOptions = [
  "Tractor",
  "Harvester",
  "Irrigation",
  "Vehicle",
  "Processing",
  "Tools",
  "Storage",
  "Other",
];
const conditionOptions = ["Active", "Maintenance", "Broken"];
const maintenanceTypeOptions = [
  "Preventive",
  "Repair",
  "Inspection",
  "Servicing",
  "Other",
];
const maintenanceStatusOptions = ["scheduled", "in_progress", "cancelled"];
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935] disabled:cursor-not-allowed disabled:bg-gray-50";

function todayDate(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function numberValue(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrency(value: number | string | null | undefined): string {
  return `RWF ${new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 0,
  }).format(numberValue(value))}`;
}

function normalized(value?: string | null): string {
  return (value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function displayLabel(value?: string | null): string {
  if (!value) return "—";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function isEquipmentSortMode(value: string): value is EquipmentSortMode {
  return [
    "name_asc",
    "name_desc",
    "purchase_newest",
    "purchase_oldest",
    "value_high",
    "value_low",
  ].includes(value);
}

function isMaintenanceSortMode(value: string): value is MaintenanceSortMode {
  return [
    "date_soonest",
    "date_latest",
    "equipment_asc",
    "equipment_desc",
    "status_asc",
    "status_desc",
  ].includes(value);
}

function dateTimestamp(value?: string | null): number {
  if (!value) return 0;
  const timestamp = new Date(`${value.slice(0, 10)}T00:00:00`).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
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

function daysFromToday(value?: string | null): number | null {
  if (!value) return null;
  const timestamp = dateTimestamp(value);
  if (!timestamp) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((timestamp - today.getTime()) / 86_400_000);
}

function createEquipmentForm(): EquipmentForm {
  return {
    farm_id: "",
    equipment_name: "",
    equipment_type: "Other",
    equipment_brand: "",
    equipment_model: "",
    equipment_serial_number: "",
    equipment_purchase_date: todayDate(),
    unit_cost: "",
    quantity: "1",
    equipment_condition: "Active",
    current_value: "",
    equipment_location: "",
    depreciation_rate: "0",
  };
}

function createMaintenanceForm(): MaintenanceForm {
  return {
    farm_id: "",
    farm_equipment_id: "",
    maintenance_type: "Preventive",
    maintenance_date: todayDate(),
    maintenance_cost: "",
    maintenance_notes: "",
    status: "scheduled",
  };
}

function createCompletionForm(): CompletionForm {
  return {
    completion_date: todayDate(),
    completed_by: "",
    completion_notes: "",
  };
}

function conditionClass(condition?: string | null): string {
  switch (normalized(condition)) {
    case "active":
      return "bg-emerald-50 text-emerald-800 ring-emerald-200";
    case "maintenance":
      return "bg-amber-50 text-amber-800 ring-amber-200";
    case "broken":
      return "bg-red-50 text-red-700 ring-red-200";
    default:
      return "bg-gray-100 text-gray-700 ring-gray-200";
  }
}

function maintenanceStatusClass(status?: string | null): string {
  if (normalized(status) === "completed") {
    return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  }
  if (normalized(status) === "cancelled") {
    return "bg-gray-100 text-gray-600 ring-gray-200";
  }
  return "bg-amber-50 text-amber-800 ring-amber-200";
}

export default function FarmEquipmentManagement() {
  usePageTitle("equipment", "Equipment");

  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [equipment, setEquipment] = useState<EquipmentRecord[]>([]);
  const [maintenances, setMaintenances] = useState<MaintenanceRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [activeTab, setActiveTab] = useState<ActiveTab>("inventory");
  const [equipmentSortMode, setEquipmentSortMode] =
    useState<EquipmentSortMode>("name_asc");
  const [maintenanceSortMode, setMaintenanceSortMode] =
    useState<MaintenanceSortMode>("date_soonest");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [editingEquipmentId, setEditingEquipmentId] = useState<
    number | string | null
  >(null);
  const [equipmentForm, setEquipmentForm] =
    useState<EquipmentForm>(createEquipmentForm);
  const [isSavingEquipment, setIsSavingEquipment] = useState(false);

  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);
  const [editingMaintenanceId, setEditingMaintenanceId] = useState<
    number | string | null
  >(null);
  const [maintenanceForm, setMaintenanceForm] =
    useState<MaintenanceForm>(createMaintenanceForm);
  const [isSavingMaintenance, setIsSavingMaintenance] = useState(false);

  const [completionTarget, setCompletionTarget] =
    useState<MaintenanceRecord | null>(null);
  const [completionForm, setCompletionForm] =
    useState<CompletionForm>(createCompletionForm);
  const [isSavingCompletion, setIsSavingCompletion] = useState(false);

  const [selectionMode, setSelectionMode] = useState<SelectionMode | null>(
    null,
  );
  const [selectionFarmId, setSelectionFarmId] = useState("");
  const [selectionEquipmentId, setSelectionEquipmentId] = useState("");
  const [selectionMaintenanceId, setSelectionMaintenanceId] = useState("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [farmResponse, equipmentResponse, maintenanceResponse] =
        await Promise.all([
          apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
          apiGet<ApiResponse<EquipmentRecord[]>>("/api/farm-equipment"),
          apiGet<ApiResponse<MaintenanceRecord[]>>(
            "/api/farm-equipment-maintenances",
          ),
        ]);
      if (
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !equipmentResponse.success ||
        !Array.isArray(equipmentResponse.data) ||
        !maintenanceResponse.success ||
        !Array.isArray(maintenanceResponse.data)
      ) {
        throw new Error("Equipment and maintenance records could not be loaded.");
      }
      setFarms(farmResponse.data);
      setEquipment(equipmentResponse.data);
      setMaintenances(maintenanceResponse.data);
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

  const filteredEquipment = useMemo(
    () =>
      equipment.filter(
        (item) =>
          selectedFarmId === "all" ||
          String(item.farm_id) === selectedFarmId,
      ),
    [equipment, selectedFarmId],
  );

  const filteredMaintenances = useMemo(
    () =>
      maintenances
        .filter(
          (item) =>
            selectedFarmId === "all" ||
            String(item.farm_id) === selectedFarmId,
        ),
    [maintenances, selectedFarmId],
  );

  const equipmentById = useMemo(
    () => new Map(equipment.map((item) => [String(item.id), item])),
    [equipment],
  );

  const sortedEquipment = useMemo(
    () =>
      [...filteredEquipment].sort((left, right) => {
        switch (equipmentSortMode) {
          case "name_desc":
            return right.equipment_name.localeCompare(left.equipment_name);
          case "purchase_newest":
            return (
              dateTimestamp(right.equipment_purchase_date) -
              dateTimestamp(left.equipment_purchase_date)
            );
          case "purchase_oldest":
            return (
              dateTimestamp(left.equipment_purchase_date) -
              dateTimestamp(right.equipment_purchase_date)
            );
          case "value_high":
            return (
              numberValue(right.current_value) -
              numberValue(left.current_value)
            );
          case "value_low":
            return (
              numberValue(left.current_value) -
              numberValue(right.current_value)
            );
          default:
            return left.equipment_name.localeCompare(right.equipment_name);
        }
      }),
    [equipmentSortMode, filteredEquipment],
  );

  const sortedMaintenances = useMemo(
    () =>
      [...filteredMaintenances].sort((left, right) => {
        switch (maintenanceSortMode) {
          case "date_latest":
            return (
              dateTimestamp(right.maintenance_date) -
              dateTimestamp(left.maintenance_date)
            );
          case "equipment_asc":
          case "equipment_desc": {
            const leftName =
              equipmentById.get(String(left.farm_equipment_id))
                ?.equipment_name || "";
            const rightName =
              equipmentById.get(String(right.farm_equipment_id))
                ?.equipment_name || "";
            return maintenanceSortMode === "equipment_asc"
              ? leftName.localeCompare(rightName)
              : rightName.localeCompare(leftName);
          }
          case "status_asc":
            return normalized(left.status).localeCompare(
              normalized(right.status),
            );
          case "status_desc":
            return normalized(right.status).localeCompare(
              normalized(left.status),
            );
          default:
            return (
              dateTimestamp(left.maintenance_date) -
              dateTimestamp(right.maintenance_date)
            );
        }
      }),
    [equipmentById, filteredMaintenances, maintenanceSortMode],
  );

  const summary = useMemo(() => {
    const equipmentCount = filteredEquipment.reduce(
      (total, item) => total + Math.max(0, numberValue(item.quantity)),
      0,
    );
    const maintenanceInProgress = filteredMaintenances.filter(
      (item) => normalized(item.status) === "in_progress",
    ).length;
    const scheduledMaintenance = filteredMaintenances.filter(
      (item) => normalized(item.status) === "scheduled",
    ).length;
    const dueMaintenance = filteredMaintenances.filter((item) => {
      const days = daysFromToday(item.maintenance_date);
      return (
        normalized(item.status) !== "completed" &&
        normalized(item.status) !== "cancelled" &&
        days != null &&
        days <= 0
      );
    }).length;

    return {
      total: equipmentCount,
      active: filteredEquipment
        .filter((item) => normalized(item.equipment_condition) === "active")
        .reduce(
          (total, item) => total + Math.max(0, numberValue(item.quantity)),
          0,
        ),
      maintenanceInProgress,
      scheduledMaintenance,
      dueMaintenance,
      totalValue: filteredEquipment.reduce(
        (total, item) => total + Math.max(0, numberValue(item.current_value)),
        0,
      ),
    };
  }, [filteredEquipment, filteredMaintenances]);

  const equipmentFormTypes = [
    ...new Set(
      [equipmentForm.equipment_type, ...equipmentTypeOptions].filter(Boolean),
    ),
  ];
  const equipmentFormConditions = [
    ...new Set(
      [equipmentForm.equipment_condition, ...conditionOptions].filter(Boolean),
    ),
  ];
  const maintenanceFormTypes = [
    ...new Set(
      [maintenanceForm.maintenance_type, ...maintenanceTypeOptions].filter(
        Boolean,
      ),
    ),
  ];
  const maintenanceFormStatuses = [
    ...new Set(
      [maintenanceForm.status, ...maintenanceStatusOptions].filter(Boolean),
    ),
  ];
  const equipmentForSelectedFarm = equipment.filter(
    (item) => String(item.farm_id) === maintenanceForm.farm_id,
  );
  const completionOptions = maintenances.filter(
    (item) =>
      String(item.farm_id) === selectionFarmId &&
      !["completed", "cancelled"].includes(normalized(item.status)),
  );
  const equipmentTotalCost =
    numberValue(equipmentForm.unit_cost) *
    Math.max(0, Math.trunc(numberValue(equipmentForm.quantity)));

  const closeEquipmentForm = () => {
    setIsEquipmentModalOpen(false);
    setEditingEquipmentId(null);
    setEquipmentForm(createEquipmentForm());
  };

  const openNewEquipmentForm = () => {
    setEditingEquipmentId(null);
    setEquipmentForm(createEquipmentForm());
    setIsEquipmentModalOpen(true);
  };

  const openEditEquipmentForm = (item: EquipmentRecord) => {
    setEditingEquipmentId(item.id);
    setEquipmentForm({
      farm_id: String(item.farm_id),
      equipment_name: item.equipment_name,
      equipment_type: item.equipment_type || "Other",
      equipment_brand: item.equipment_brand || "",
      equipment_model: item.equipment_model || "",
      equipment_serial_number: item.equipment_serial_number || "",
      equipment_purchase_date:
        item.equipment_purchase_date?.slice(0, 10) || todayDate(),
      unit_cost: item.unit_cost == null ? "" : String(item.unit_cost),
      quantity: item.quantity == null ? "1" : String(item.quantity),
      equipment_condition: item.equipment_condition || "Active",
      current_value:
        item.current_value == null ? "" : String(item.current_value),
      equipment_location: item.equipment_location || "",
      depreciation_rate:
        item.depreciation_rate == null ? "0" : String(item.depreciation_rate),
    });
    setIsEquipmentModalOpen(true);
  };

  const openScheduleForm = (item?: EquipmentRecord) => {
    setEditingMaintenanceId(null);
    setMaintenanceForm({
      ...createMaintenanceForm(),
      farm_id: item ? String(item.farm_id) : "",
      farm_equipment_id: item ? String(item.id) : "",
    });
    setIsMaintenanceModalOpen(true);
  };

  const openEditMaintenanceForm = (item: MaintenanceRecord) => {
    setEditingMaintenanceId(item.id);
    setMaintenanceForm({
      farm_id: String(item.farm_id),
      farm_equipment_id: String(item.farm_equipment_id),
      maintenance_type: item.maintenance_type || "Other",
      maintenance_date: item.maintenance_date.slice(0, 10),
      maintenance_cost:
        item.maintenance_cost == null ? "" : String(item.maintenance_cost),
      maintenance_notes: item.maintenance_notes || "",
      status: item.status || "scheduled",
    });
    setIsMaintenanceModalOpen(true);
  };

  const closeMaintenanceForm = () => {
    setIsMaintenanceModalOpen(false);
    setEditingMaintenanceId(null);
    setMaintenanceForm(createMaintenanceForm());
  };

  const openCompletionForm = (item: MaintenanceRecord) => {
    setCompletionTarget(item);
    setCompletionForm({
      completion_date: item.completion_date?.slice(0, 10) || todayDate(),
      completed_by: item.completed_by || "",
      completion_notes: item.completion_notes || "",
    });
  };

  const openSelection = (mode: SelectionMode) => {
    setSelectionMode(mode);
    setSelectionFarmId("");
    setSelectionEquipmentId("");
    setSelectionMaintenanceId("");
  };

  const continueSelection = () => {
    if (selectionMode === "schedule") {
      const item = equipment.find(
        (entry) => String(entry.id) === selectionEquipmentId,
      );
      if (!item || String(item.farm_id) !== selectionFarmId) {
        toast.error("Choose equipment that belongs to the selected farm.");
        return;
      }
      setSelectionMode(null);
      openScheduleForm(item);
      return;
    }
    if (selectionMode === "complete") {
      const item = completionOptions.find(
        (entry) => String(entry.id) === selectionMaintenanceId,
      );
      if (!item) {
        toast.error("Choose a scheduled maintenance record.");
        return;
      }
      setSelectionMode(null);
      openCompletionForm(item);
    }
  };

  const saveEquipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const unitCost = Number(equipmentForm.unit_cost);
    const quantity = Number(equipmentForm.quantity);
    const currentValue = equipmentForm.current_value.trim()
      ? Number(equipmentForm.current_value)
      : equipmentTotalCost;
    const depreciationRate = Number(equipmentForm.depreciation_rate || 0);
    if (!equipmentForm.farm_id) {
      toast.error("Select a farm before saving equipment.");
      return;
    }
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      toast.error("Enter a valid non-negative unit cost.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      toast.error("Quantity must be a whole number greater than zero.");
      return;
    }
    if (!Number.isFinite(currentValue) || currentValue < 0) {
      toast.error("Enter a valid current value.");
      return;
    }
    if (
      !Number.isFinite(depreciationRate) ||
      depreciationRate < 0 ||
      depreciationRate > 100
    ) {
      toast.error("Depreciation rate must be between 0 and 100 percent.");
      return;
    }
    const payload = {
      farm_id: Number(equipmentForm.farm_id),
      equipment_name: equipmentForm.equipment_name.trim(),
      equipment_type: equipmentForm.equipment_type,
      equipment_brand: equipmentForm.equipment_brand.trim() || null,
      equipment_model: equipmentForm.equipment_model.trim() || null,
      equipment_serial_number:
        equipmentForm.equipment_serial_number.trim() || null,
      equipment_purchase_date: equipmentForm.equipment_purchase_date || null,
      unit_cost: unitCost,
      quantity,
      total_cost: Math.round(unitCost * quantity * 100) / 100,
      equipment_condition: equipmentForm.equipment_condition,
      current_value: Math.round(currentValue * 100) / 100,
      equipment_location: equipmentForm.equipment_location.trim() || null,
      depreciation_rate: depreciationRate,
    };
    try {
      setIsSavingEquipment(true);
      const response = editingEquipmentId
        ? await apiPut<ApiResponse<EquipmentRecord>>(
            `/api/farm-equipment/${editingEquipmentId}`,
            payload,
          )
        : await apiPost<ApiResponse<EquipmentRecord>>(
            "/api/farm-equipment",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(response.message || "Equipment could not be saved.");
      }
      setEquipment((current) =>
        editingEquipmentId
          ? current.map((item) =>
              String(item.id) === String(editingEquipmentId)
                ? response.data!
                : item,
            )
          : [response.data!, ...current],
      );
      toast.success(
        editingEquipmentId
          ? "Equipment updated successfully."
          : "Equipment added successfully.",
      );
      closeEquipmentForm();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSavingEquipment(false);
    }
  };

  const updateEquipmentCondition = async (
    item: EquipmentRecord,
    condition: string,
  ) => {
    try {
      const response = await apiPut<ApiResponse<EquipmentRecord>>(
        `/api/farm-equipment/${item.id}`,
        { equipment_condition: condition },
      );
      if (!response.success || !response.data) {
        throw new Error(response.message || "Equipment status could not be updated.");
      }
      setEquipment((current) =>
        current.map((entry) =>
          String(entry.id) === String(item.id) ? response.data! : entry,
        ),
      );
      toast.success(`${item.equipment_name} marked ${condition.toLowerCase()}.`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const saveMaintenance = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const selectedEquipment = equipment.find(
      (item) => String(item.id) === maintenanceForm.farm_equipment_id,
    );
    if (!maintenanceForm.farm_id || !selectedEquipment) {
      toast.error("Select a farm first, then choose its equipment.");
      return;
    }
    if (String(selectedEquipment.farm_id) !== maintenanceForm.farm_id) {
      toast.error("Selected equipment does not belong to this farm.");
      return;
    }
    const cost = maintenanceForm.maintenance_cost.trim()
      ? Number(maintenanceForm.maintenance_cost)
      : null;
    if (cost != null && (!Number.isFinite(cost) || cost < 0)) {
      toast.error("Maintenance cost must be a non-negative number.");
      return;
    }
    const payload = {
      farm_id: Number(maintenanceForm.farm_id),
      farm_equipment_id: Number(maintenanceForm.farm_equipment_id),
      maintenance_type: maintenanceForm.maintenance_type.trim(),
      maintenance_date: maintenanceForm.maintenance_date,
      maintenance_cost: cost,
      maintenance_notes: maintenanceForm.maintenance_notes.trim() || null,
      status: maintenanceForm.status,
    };
    try {
      setIsSavingMaintenance(true);
      const response = editingMaintenanceId
        ? await apiPut<ApiResponse<MaintenanceRecord>>(
            `/api/farm-equipment-maintenances/${editingMaintenanceId}`,
            payload,
          )
        : await apiPost<ApiResponse<MaintenanceRecord>>(
            "/api/farm-equipment-maintenances",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(
          response.message || "Maintenance could not be scheduled.",
        );
      }
      toast.success(
        editingMaintenanceId
          ? "Maintenance updated successfully."
          : "Maintenance scheduled successfully.",
      );
      closeMaintenanceForm();
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSavingMaintenance(false);
    }
  };

  const saveCompletion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!completionTarget) return;
    const payload = {
      status: "completed",
      completion_date: completionForm.completion_date,
      completed_by: completionForm.completed_by.trim() || null,
      completion_notes: completionForm.completion_notes.trim() || null,
    };
    try {
      setIsSavingCompletion(true);
      const response = await apiPut<ApiResponse<MaintenanceRecord>>(
        `/api/farm-equipment-maintenances/${completionTarget.id}`,
        payload,
      );
      if (!response.success || !response.data) {
        throw new Error(
          response.message || "Maintenance could not be completed.",
        );
      }
      setMaintenances((current) =>
        current.map((item) =>
          String(item.id) === String(completionTarget.id)
            ? response.data!
            : item,
        ),
      );
      toast.success("Maintenance marked as completed.");
      setCompletionTarget(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSavingCompletion(false);
    }
  };

  const summaryCards = [
    {
      label: "Total Equipment",
      value: summary.total.toLocaleString(),
      icon: Settings,
      iconClass: "bg-emerald-50 text-[#076935]",
    },
    {
      label: "Active",
      value: summary.active.toLocaleString(),
      icon: CheckCircle2,
      iconClass: "bg-emerald-100 text-emerald-800",
    },
    {
      label: "In Maintenance",
      value: summary.maintenanceInProgress.toLocaleString(),
      icon: Wrench,
      iconClass: "bg-amber-50 text-amber-700",
    },
    {
      label: "Scheduled Maintenance",
      value: summary.scheduledMaintenance.toLocaleString(),
      icon: CalendarDays,
      iconClass: "bg-blue-50 text-blue-700",
    },
    {
      label: "Due Maintenance",
      value: summary.dueMaintenance.toLocaleString(),
      icon: CalendarDays,
      iconClass: "bg-blue-50 text-blue-700",
    },
    {
      label: "Total Value",
      value: formatCurrency(summary.totalValue),
      icon: ClipboardCheck,
      iconClass: "bg-gray-100 text-gray-600",
    },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#076935]">
            Farm management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Equipment &amp; Asset Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage equipment, farm-specific maintenance schedules, and asset
            values.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-600">
          Farm
          <select
            value={selectedFarmId}
            onChange={(event) => setSelectedFarmId(event.target.value)}
            className="min-w-52 rounded-lg border border-gray-300 bg-white px-3 py-2.5 outline-none focus:border-[#076935]"
          >
            <option value="all">All farms</option>
            {farms.map((farm) => (
              <option key={farm.id} value={String(farm.id)}>
                {farm.farm_name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="font-semibold underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex min-h-28 items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-500">{card.label}</p>
                <p className="mt-2 truncate text-xl font-bold text-gray-900">
                  {card.value}
                </p>
              </div>
              <span className={`shrink-0 rounded-xl p-3 ${card.iconClass}`}>
                <Icon size={21} strokeWidth={1.8} />
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={openNewEquipmentForm}
          className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#055028]"
        >
          <CirclePlus size={17} />
          Add Equipment
        </button>
        <button
          type="button"
          onClick={() => openSelection("schedule")}
          className="inline-flex items-center gap-2 rounded-lg border border-[#076935]/20 bg-white px-4 py-2.5 text-sm font-bold text-[#076935] transition hover:bg-emerald-50"
        >
          <CalendarDays size={17} />
          Schedule Maintenance
        </button>
        <button
          type="button"
          onClick={() => openSelection("complete")}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-[#076935] transition hover:bg-emerald-100"
        >
          <CheckCircle2 size={17} />
          Complete Maintenance
        </button>
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-1 border-b border-gray-200 px-4 pt-3">
          <button
            type="button"
            onClick={() => setActiveTab("inventory")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold ${
              activeTab === "inventory"
                ? "border-[#076935] text-[#076935]"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <Settings size={16} />
            Equipment Inventory
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("maintenance")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold ${
              activeTab === "maintenance"
                ? "border-[#076935] text-[#076935]"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <CalendarDays size={16} />
            Maintenance Schedule
          </button>
        </div>

        {isLoading ? (
          <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-gray-500">
            <LoaderCircle size={20} className="animate-spin text-[#076935]" />
            Loading equipment records…
          </div>
        ) : activeTab === "inventory" ? (
          filteredEquipment.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
              <Settings size={30} className="text-gray-300" />
              <h2 className="mt-3 font-semibold text-gray-900">
                No equipment for this farm
              </h2>
              <p className="mt-1 max-w-md text-sm text-gray-500">
                Add equipment and select its farm to start managing assets.
              </p>
              <button
                type="button"
                onClick={openNewEquipmentForm}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2 text-sm font-semibold text-white hover:bg-[#05582c]"
              >
                <CirclePlus size={16} />
                Add Equipment
              </button>
            </div>
          ) : (
            <>
              <div className="flex justify-end border-b border-gray-100 p-4">
                <label className="block min-w-48 text-xs font-semibold text-gray-600">
                  Sort by
                  <select
                    value={equipmentSortMode}
                    onChange={(event) => {
                      if (isEquipmentSortMode(event.target.value)) {
                        setEquipmentSortMode(event.target.value);
                      }
                    }}
                    className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-normal text-gray-900 outline-none focus:border-[#076935]"
                  >
                    <option value="name_asc">Equipment name (A–Z)</option>
                    <option value="name_desc">Equipment name (Z–A)</option>
                    <option value="purchase_newest">Purchase date (newest)</option>
                    <option value="purchase_oldest">Purchase date (oldest)</option>
                    <option value="value_high">Current value (highest)</option>
                    <option value="value_low">Current value (lowest)</option>
                  </select>
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1180px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
                    <tr>
                      <th className="px-4 py-3">Equipment</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Brand / Model</th>
                      <th className="px-4 py-3">Purchase info</th>
                      <th className="px-4 py-3">Current value</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Maintenance</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sortedEquipment.map((item) => {
                    const farm = farms.find(
                      (entry) => String(entry.id) === String(item.farm_id),
                    );
                    const itemMaintenances = maintenances.filter(
                      (maintenance) =>
                        String(maintenance.farm_equipment_id) ===
                        String(item.id),
                    );
                    const pendingMaintenance = itemMaintenances.filter(
                      (maintenance) =>
                        !["completed", "cancelled"].includes(
                          normalized(maintenance.status),
                        ),
                    );
                    const condition = item.equipment_condition || "Unknown";
                    return (
                      <tr
                        key={item.id}
                        className="align-top transition hover:bg-gray-50/70"
                      >
                        <td className="px-4 py-4">
                          <p className="font-semibold text-gray-900">
                            {item.equipment_name}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            S/N: {item.equipment_serial_number || "Not recorded"}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {farm?.farm_name || "Farm unavailable"}
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
                            {item.equipment_type || "Other"}
                          </span>
                          <p className="mt-1 text-xs text-gray-500">
                            Qty: {numberValue(item.quantity)}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-gray-700">
                          <div>{item.equipment_brand || "—"}</div>
                          <div className="mt-1 text-xs text-gray-500">
                            {item.equipment_model || "—"}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-gray-800">
                            {formatDate(item.equipment_purchase_date)}
                          </div>
                          <div className="mt-1 text-sm text-emerald-700">
                            {formatCurrency(item.total_cost)}
                          </div>
                          <div className="mt-1 text-xs text-gray-500">
                            Unit cost {formatCurrency(item.unit_cost)}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-semibold text-gray-900">
                            {formatCurrency(item.current_value)}
                          </div>
                          <div className="mt-1 text-xs text-gray-500">
                            {numberValue(item.depreciation_rate)}% depreciation
                          </div>
                        </td>
                        <td className="px-4 py-4 text-gray-700">
                          {item.equipment_location || "—"}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${conditionClass(condition)}`}
                          >
                            {displayLabel(condition)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-800">
                            {itemMaintenances.length}{" "}
                            {itemMaintenances.length === 1
                              ? "record"
                              : "records"}
                          </span>
                          {pendingMaintenance.length > 0 && (
                            <p className="mt-1 text-xs text-amber-700">
                              {pendingMaintenance.length} open
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                              >
                                Actions
                                <ChevronDown size={15} />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              side="bottom"
                              collisionPadding={8}
                              className="max-h-[min(60vh,24rem)] w-56 max-w-[calc(100vw-1rem)] overflow-y-auto"
                            >
                              <DropdownMenuItem
                                onSelect={() => openEditEquipmentForm(item)}
                                className="text-gray-700"
                              >
                                <Pencil size={15} />
                                Edit equipment
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => openScheduleForm(item)}
                                className="text-gray-700"
                              >
                                <CalendarDays size={15} />
                                Schedule maintenance
                              </DropdownMenuItem>
                              {normalized(condition) !== "maintenance" && (
                                <DropdownMenuItem
                                  onSelect={() =>
                                    void updateEquipmentCondition(
                                      item,
                                      "Maintenance",
                                    )
                                  }
                                  className="text-amber-700"
                                >
                                  <Wrench size={15} />
                                  Mark for maintenance
                                </DropdownMenuItem>
                              )}
                              {normalized(condition) !== "broken" && (
                                <DropdownMenuItem
                                  onSelect={() =>
                                    void updateEquipmentCondition(item, "Broken")
                                  }
                                  className="text-red-700"
                                >
                                  <AlertTriangle size={15} />
                                  Mark as broken
                                </DropdownMenuItem>
                              )}
                              {normalized(condition) !== "active" && (
                                <DropdownMenuItem
                                  onSelect={() =>
                                    void updateEquipmentCondition(item, "Active")
                                  }
                                  className="text-emerald-700"
                                >
                                  <CheckCircle2 size={15} />
                                  Mark as active
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : filteredMaintenances.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
            <CalendarDays size={30} className="text-gray-300" />
            <h2 className="mt-3 font-semibold text-gray-900">
              No maintenance scheduled
            </h2>
            <p className="mt-1 max-w-md text-sm text-gray-500">
              Schedule service for equipment on the selected farm.
            </p>
            <button
              type="button"
              onClick={() => openSelection("schedule")}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2 text-sm font-semibold text-white hover:bg-[#05582c]"
            >
              <CalendarDays size={16} />
              Schedule Maintenance
            </button>
          </div>
        ) : (
          <>
            <div className="flex justify-end border-b border-gray-100 p-4">
              <label className="block min-w-48 text-xs font-semibold text-gray-600">
                Sort by
                <select
                  value={maintenanceSortMode}
                  onChange={(event) => {
                    if (isMaintenanceSortMode(event.target.value)) {
                      setMaintenanceSortMode(event.target.value);
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-normal text-gray-900 outline-none focus:border-[#076935]"
                >
                  <option value="date_soonest">Scheduled date (soonest)</option>
                  <option value="date_latest">Scheduled date (latest)</option>
                  <option value="equipment_asc">Equipment name (A–Z)</option>
                  <option value="equipment_desc">Equipment name (Z–A)</option>
                  <option value="status_asc">Status (A–Z)</option>
                  <option value="status_desc">Status (Z–A)</option>
                </select>
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Equipment</th>
                    <th className="px-4 py-3">Farm</th>
                    <th className="px-4 py-3">Maintenance type</th>
                    <th className="px-4 py-3">Scheduled date</th>
                    <th className="px-4 py-3">Cost</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Completion</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sortedMaintenances.map((maintenance) => {
                  const item = equipmentById.get(
                    String(maintenance.farm_equipment_id),
                  );
                  const status = normalized(maintenance.status) || "scheduled";
                  const dueIn = daysFromToday(maintenance.maintenance_date);
                  return (
                    <tr
                      key={maintenance.id}
                      className="align-top hover:bg-gray-50/70"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-gray-900">
                          {item?.equipment_name || "Equipment unavailable"}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {item?.equipment_serial_number || ""}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {farms.find(
                          (farm) =>
                            String(farm.id) === String(maintenance.farm_id),
                        )?.farm_name || "Farm unavailable"}
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {maintenance.maintenance_type}
                        {maintenance.maintenance_notes && (
                          <p className="mt-1 max-w-xs text-xs text-gray-500">
                            {maintenance.maintenance_notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-gray-800">
                          {formatDate(maintenance.maintenance_date)}
                        </p>
                        {status !== "completed" &&
                          status !== "cancelled" &&
                          dueIn != null && (
                            <p
                              className={`mt-1 text-xs ${dueIn <= 30 ? "font-medium text-amber-700" : "text-gray-500"}`}
                            >
                              {dueIn < 0
                                ? `${Math.abs(dueIn)} days overdue`
                                : dueIn === 0
                                  ? "Due today"
                                  : `In ${dueIn} days`}
                            </p>
                          )}
                      </td>
                      <td className="px-4 py-4 text-gray-800">
                        {formatCurrency(maintenance.maintenance_cost)}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${maintenanceStatusClass(status)}`}
                        >
                          {displayLabel(status)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {maintenance.completion_date ? (
                          <>
                            <p className="text-gray-800">
                              {formatDate(maintenance.completion_date)}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {maintenance.completed_by || "Completed"}
                            </p>
                          </>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                              Actions
                              <ChevronDown size={15} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            side="bottom"
                            collisionPadding={8}
                            className="max-h-[min(60vh,24rem)] w-52 max-w-[calc(100vw-1rem)] overflow-y-auto"
                          >
                            <DropdownMenuItem
                              onSelect={() =>
                                openEditMaintenanceForm(maintenance)
                              }
                              className="text-gray-700"
                            >
                              <Pencil size={15} />
                              Edit schedule
                            </DropdownMenuItem>
                            {!["completed", "cancelled"].includes(status) && (
                              <DropdownMenuItem
                                onSelect={() =>
                                  openCompletionForm(maintenance)
                                }
                                className="text-emerald-700"
                              >
                                <CheckCircle2 size={15} />
                                Mark complete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <Modal
        open={isEquipmentModalOpen}
        onClose={closeEquipmentForm}
        title={editingEquipmentId ? "Edit equipment" : "Add equipment"}
        size="lg"
      >
        <form onSubmit={saveEquipment} className="space-y-5">
          <p className="text-sm text-gray-500">
            Select the farm first. Asset and maintenance records remain tied to
            their farm.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700">
              Farm <span className="text-red-600">*</span>
              <select
                required
                value={equipmentForm.farm_id}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    farm_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select farm first</option>
                {farms.map((farm) => (
                  <option key={farm.id} value={String(farm.id)}>
                    {farm.farm_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Equipment name <span className="text-red-600">*</span>
              <input
                required
                maxLength={255}
                value={equipmentForm.equipment_name}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_name: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Type <span className="text-red-600">*</span>
              <select
                required
                value={equipmentForm.equipment_type}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_type: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {equipmentFormTypes.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Condition
              <select
                value={equipmentForm.equipment_condition}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_condition: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {equipmentFormConditions.map((option) => (
                  <option key={option} value={option}>
                    {displayLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Brand
              <input
                value={equipmentForm.equipment_brand}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_brand: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Model
              <input
                value={equipmentForm.equipment_model}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_model: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Serial number
              <input
                value={equipmentForm.equipment_serial_number}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_serial_number: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Purchase date
              <input
                type="date"
                value={equipmentForm.equipment_purchase_date}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_purchase_date: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Unit cost (RWF) <span className="text-red-600">*</span>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={equipmentForm.unit_cost}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    unit_cost: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Quantity <span className="text-red-600">*</span>
              <input
                required
                type="number"
                min="1"
                step="1"
                value={equipmentForm.quantity}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    quantity: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Total purchase cost (RWF)
              <input
                readOnly
                value={equipmentTotalCost.toFixed(2)}
                className={`${inputClass} bg-gray-50`}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Current value (RWF)
              <input
                type="number"
                min="0"
                step="0.01"
                value={equipmentForm.current_value || equipmentTotalCost || ""}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    current_value: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Depreciation rate (%)
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={equipmentForm.depreciation_rate}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    depreciation_rate: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700 sm:col-span-2">
              Location
              <input
                value={equipmentForm.equipment_location}
                onChange={(event) =>
                  setEquipmentForm((current) => ({
                    ...current,
                    equipment_location: event.target.value,
                  }))
                }
                placeholder="Storage room, field, or building"
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={closeEquipmentForm}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingEquipment}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c] disabled:opacity-60"
            >
              {isSavingEquipment && (
                <LoaderCircle size={16} className="animate-spin" />
              )}
              {editingEquipmentId ? "Save equipment" : "Add equipment"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={isMaintenanceModalOpen}
        onClose={closeMaintenanceForm}
        title={
          editingMaintenanceId
            ? "Edit maintenance schedule"
            : "Schedule maintenance"
        }
        size="md"
      >
        <form onSubmit={saveMaintenance} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700 sm:col-span-2">
              Farm <span className="text-red-600">*</span>
              <select
                required
                value={maintenanceForm.farm_id}
                onChange={(event) =>
                  setMaintenanceForm((current) => ({
                    ...current,
                    farm_id: event.target.value,
                    farm_equipment_id: "",
                  }))
                }
                className={inputClass}
              >
                <option value="">Select farm first</option>
                {farms.map((farm) => (
                  <option key={farm.id} value={String(farm.id)}>
                    {farm.farm_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700 sm:col-span-2">
              Equipment <span className="text-red-600">*</span>
              <select
                required
                disabled={!maintenanceForm.farm_id}
                value={maintenanceForm.farm_equipment_id}
                onChange={(event) =>
                  setMaintenanceForm((current) => ({
                    ...current,
                    farm_equipment_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select equipment</option>
                {equipmentForSelectedFarm.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.equipment_name}
                    {item.equipment_serial_number
                      ? ` · ${item.equipment_serial_number}`
                      : ""}
                  </option>
                ))}
              </select>
              {maintenanceForm.farm_id &&
                equipmentForSelectedFarm.length === 0 && (
                  <span className="mt-1 block text-xs font-normal text-amber-700">
                    Add equipment to this farm before scheduling maintenance.
                  </span>
                )}
            </label>
            <label className="text-sm font-medium text-gray-700">
              Maintenance type <span className="text-red-600">*</span>
              <select
                required
                value={maintenanceForm.maintenance_type}
                onChange={(event) =>
                  setMaintenanceForm((current) => ({
                    ...current,
                    maintenance_type: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {maintenanceFormTypes.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Scheduled date <span className="text-red-600">*</span>
              <input
                required
                type="date"
                value={maintenanceForm.maintenance_date}
                onChange={(event) =>
                  setMaintenanceForm((current) => ({
                    ...current,
                    maintenance_date: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Estimated cost (RWF)
              <input
                type="number"
                min="0"
                step="0.01"
                value={maintenanceForm.maintenance_cost}
                onChange={(event) =>
                  setMaintenanceForm((current) => ({
                    ...current,
                    maintenance_cost: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Schedule status
              <select
                value={maintenanceForm.status}
                onChange={(event) =>
                  setMaintenanceForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {maintenanceFormStatuses.map((option) => (
                  <option key={option} value={option}>
                    {displayLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700 sm:col-span-2">
              Maintenance notes
              <textarea
                rows={3}
                value={maintenanceForm.maintenance_notes}
                onChange={(event) =>
                  setMaintenanceForm((current) => ({
                    ...current,
                    maintenance_notes: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={closeMaintenanceForm}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingMaintenance}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c] disabled:opacity-60"
            >
              {isSavingMaintenance && (
                <LoaderCircle size={16} className="animate-spin" />
              )}
              {editingMaintenanceId ? "Save schedule" : "Schedule maintenance"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(completionTarget)}
        onClose={() => setCompletionTarget(null)}
        title="Complete maintenance"
        size="md"
      >
        {completionTarget && (
          <form onSubmit={saveCompletion} className="space-y-5">
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm">
              <p className="font-semibold text-emerald-900">
                {equipmentById.get(
                  String(completionTarget.farm_equipment_id),
                )?.equipment_name || "Equipment"}
              </p>
              <p className="mt-1 text-emerald-800">
                {completionTarget.maintenance_type} ·{" "}
                {formatDate(completionTarget.maintenance_date)}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-gray-700">
                Completion date <span className="text-red-600">*</span>
                <input
                  required
                  type="date"
                  value={completionForm.completion_date}
                  onChange={(event) =>
                    setCompletionForm((current) => ({
                      ...current,
                      completion_date: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Completed by
                <input
                  value={completionForm.completed_by}
                  onChange={(event) =>
                    setCompletionForm((current) => ({
                      ...current,
                      completed_by: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700 sm:col-span-2">
                Completion notes
                <textarea
                  rows={3}
                  value={completionForm.completion_notes}
                  onChange={(event) =>
                    setCompletionForm((current) => ({
                      ...current,
                      completion_notes: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => setCompletionTarget(null)}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingCompletion}
                className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c] disabled:opacity-60"
              >
                {isSavingCompletion && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                Complete maintenance
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(selectionMode)}
        onClose={() => setSelectionMode(null)}
        title={
          selectionMode === "schedule"
            ? "Choose a farm and equipment"
            : "Choose a farm and scheduled maintenance"
        }
        size="sm"
      >
        <div className="space-y-4">
          <label className="block text-sm font-medium text-gray-700">
            Farm <span className="text-red-600">*</span>
            <select
              required
              value={selectionFarmId}
              onChange={(event) => {
                setSelectionFarmId(event.target.value);
                setSelectionEquipmentId("");
                setSelectionMaintenanceId("");
              }}
              className={inputClass}
            >
              <option value="">Select farm first</option>
              {farms.map((farm) => (
                <option key={farm.id} value={String(farm.id)}>
                  {farm.farm_name}
                </option>
              ))}
            </select>
          </label>
          {selectionMode === "schedule" ? (
            <label className="block text-sm font-medium text-gray-700">
              Equipment <span className="text-red-600">*</span>
              <select
                required
                disabled={!selectionFarmId}
                value={selectionEquipmentId}
                onChange={(event) =>
                  setSelectionEquipmentId(event.target.value)
                }
                className={inputClass}
              >
                <option value="">Select equipment</option>
                {equipment
                  .filter(
                    (item) => String(item.farm_id) === selectionFarmId,
                  )
                  .map((item) => (
                    <option key={item.id} value={String(item.id)}>
                      {item.equipment_name}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <label className="block text-sm font-medium text-gray-700">
              Scheduled maintenance <span className="text-red-600">*</span>
              <select
                required
                disabled={!selectionFarmId}
                value={selectionMaintenanceId}
                onChange={(event) =>
                  setSelectionMaintenanceId(event.target.value)
                }
                className={inputClass}
              >
                <option value="">Select maintenance</option>
                {completionOptions.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {equipmentById.get(String(item.farm_equipment_id))
                      ?.equipment_name || "Equipment"}{" "}
                    — {item.maintenance_type} —{" "}
                    {formatDate(item.maintenance_date)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={() => setSelectionMode(null)}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                !selectionFarmId ||
                (selectionMode === "schedule"
                  ? !selectionEquipmentId
                  : !selectionMaintenanceId)
              }
              onClick={continueSelection}
              className="rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
