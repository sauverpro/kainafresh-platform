import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bug,
  CalendarDays,
  ChevronDown,
  Droplets,
  MapPinned,
  Package,
  ShieldAlert,
  Sprout,
  Tractor,
  Wallet,
  Wrench,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../../../components/ui/dropdown-menu";
import MetricCard from "../../../components/ui/MetricCard";
import { apiGet } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
  farm_location?: string | null;
  farm_size?: number | string | null;
}

interface CropZoneRecord {
  id: number | string;
  farm_id: number | string;
  zone_name: string;
  zone_size?: number | string | null;
}

interface CropPlanRecord {
  id: number | string;
  crop_zone_id: number | string;
  crop_name: string;
  harvest_date?: string | null;
  status?: string | null;
}

interface HarvestRecord {
  id: number | string;
  crop_plan_id: number | string;
  harvest_date?: string | null;
}

interface WaterResourceRecord {
  id: number | string;
  farm_id: number | string;
  source_name: string;
  source_type?: string | null;
  capacity?: number | string | null;
  status?: string | null;
}

interface FarmInputRecord {
  id: number | string;
  farm_id: number | string;
  input_name: string;
  input_unit?: string | null;
  input_quantity?: number | string | null;
  current_stock?: number | string | null;
  minimum_stock?: number | string | null;
}

interface FarmInputBatchRecord {
  id: number | string;
  farm_input_id: number | string;
  remaining_quantity: number | string;
  expiry_date?: string | null;
}

interface PestRecord {
  id: number | string;
  farm_id: number | string;
  pest_name: string;
  pest_severity?: string | null;
  status?: string | null;
}

interface EquipmentRecord {
  id: number | string;
  farm_id: number | string;
  equipment_name: string;
  equipment_condition?: string | null;
}

interface MaintenanceRecord {
  id: number | string;
  farm_id: number | string;
  maintenance_type: string;
  maintenance_date: string;
  status?: string | null;
}

interface BudgetRecord {
  id: number | string;
  farm_id: number | string;
  budget_year: number | string;
  total_budget: number | string;
}

interface ExpenseRecord {
  id: number | string;
  farm_id: number | string;
  budget_id?: number | string | null;
  expense_date: string;
  amount: number | string;
  is_emergency?: boolean | number | string;
}

interface RiskRecord {
  id: number | string;
  farm_id: number | string;
  risk_type: string;
  ranking: string;
  status: string;
}

interface DashboardData {
  farms: FarmRecord[];
  zones: CropZoneRecord[];
  cropPlans: CropPlanRecord[];
  harvests: HarvestRecord[];
  waterResources: WaterResourceRecord[];
  inputs: FarmInputRecord[];
  inputBatches: FarmInputBatchRecord[];
  pests: PestRecord[];
  equipment: EquipmentRecord[];
  maintenance: MaintenanceRecord[];
  budgets: BudgetRecord[];
  expenses: ExpenseRecord[];
  risks: RiskRecord[];
}

interface CollectionResult<T> {
  data: T[];
  error?: string;
}

interface DashboardAlert {
  id: string;
  title: string;
  detail: string;
  farmName: string;
  href: string;
  priority: number;
  tone: "critical" | "warning" | "info";
}

const EMPTY_DASHBOARD: DashboardData = {
  farms: [],
  zones: [],
  cropPlans: [],
  harvests: [],
  waterResources: [],
  inputs: [],
  inputBatches: [],
  pests: [],
  equipment: [],
  maintenance: [],
  budgets: [],
  expenses: [],
  risks: [],
};

const resourceLabels: Record<keyof DashboardData, string> = {
  farms: "Farms",
  zones: "Crop zones",
  cropPlans: "Crop plans",
  harvests: "Harvest records",
  waterResources: "Water resources",
  inputs: "Farm inputs",
  inputBatches: "Input batches",
  pests: "Pest reports",
  equipment: "Equipment",
  maintenance: "Equipment maintenance",
  budgets: "Budgets",
  expenses: "Expenses",
  risks: "Risk assessments",
};

const currentYear = new Date().getFullYear();

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

async function loadCollection<T>(
  endpoint: string,
  label: string,
): Promise<CollectionResult<T>> {
  try {
    const response = await apiGet<ApiResponse<T[]>>(endpoint);
    if (!response.success || !Array.isArray(response.data)) {
      throw new Error(response.message || `${label} could not be loaded.`);
    }
    return { data: response.data };
  } catch (error) {
    return { data: [], error: errorMessage(error) };
  }
}

function numberValue(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrency(value: number): string {
  return `RWF ${new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 0,
  }).format(value)}`;
}

function normalized(value?: string | null): string {
  return (value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function daysFromToday(value?: string | null): number | null {
  if (!value) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

function formatDate(value?: string | null): string {
  if (!value) return "Date not set";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function currentStock(input: FarmInputRecord): number {
  const stock =
    input.current_stock == null || input.current_stock === ""
      ? input.input_quantity
      : input.current_stock;
  return numberValue(stock);
}

function isLowStock(input: FarmInputRecord): boolean {
  if (input.minimum_stock == null || input.minimum_stock === "") return false;
  return currentStock(input) <= numberValue(input.minimum_stock);
}

function isEmergencyExpense(expense: ExpenseRecord): boolean {
  return (
    expense.is_emergency === true ||
    expense.is_emergency === 1 ||
    expense.is_emergency === "1" ||
    expense.is_emergency === "true"
  );
}

function toneClass(tone: DashboardAlert["tone"]): string {
  if (tone === "critical") return "bg-red-50 text-red-700";
  if (tone === "warning") return "bg-amber-50 text-amber-800";
  return "bg-sky-50 text-sky-800";
}

export default function FarmDashboard() {
  usePageTitle("farm-dashboard", "Farm Dashboard");

  const [data, setData] = useState<DashboardData>(EMPTY_DASHBOARD);
  const [resourceErrors, setResourceErrors] = useState<
    Partial<Record<keyof DashboardData, string>>
  >({});
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    const [
      farms,
      zones,
      cropPlans,
      harvests,
      waterResources,
      inputs,
      inputBatches,
      pests,
      equipment,
      maintenance,
      budgets,
      expenses,
      risks,
    ] = await Promise.all([
      loadCollection<FarmRecord>("/api/farms", resourceLabels.farms),
      loadCollection<CropZoneRecord>("/api/crop-zones", resourceLabels.zones),
      loadCollection<CropPlanRecord>(
        "/api/crop-plans",
        resourceLabels.cropPlans,
      ),
      loadCollection<HarvestRecord>("/api/harvests", resourceLabels.harvests),
      loadCollection<WaterResourceRecord>(
        "/api/water-resources",
        resourceLabels.waterResources,
      ),
      loadCollection<FarmInputRecord>("/api/farm-inputs", resourceLabels.inputs),
      loadCollection<FarmInputBatchRecord>(
        "/api/farm-input-batches",
        resourceLabels.inputBatches,
      ),
      loadCollection<PestRecord>("/api/farm-pests", resourceLabels.pests),
      loadCollection<EquipmentRecord>(
        "/api/farm-equipment",
        resourceLabels.equipment,
      ),
      loadCollection<MaintenanceRecord>(
        "/api/farm-equipment-maintenances",
        resourceLabels.maintenance,
      ),
      loadCollection<BudgetRecord>(
        "/api/farm-budgets",
        resourceLabels.budgets,
      ),
      loadCollection<ExpenseRecord>(
        "/api/farm-expenses",
        resourceLabels.expenses,
      ),
      loadCollection<RiskRecord>(
        "/api/farm-risk-assessments",
        resourceLabels.risks,
      ),
    ]);

    const results = {
      farms,
      zones,
      cropPlans,
      harvests,
      waterResources,
      inputs,
      inputBatches,
      pests,
      equipment,
      maintenance,
      budgets,
      expenses,
      risks,
    };
    const nextErrors: Partial<Record<keyof DashboardData, string>> = {};
    for (const [key, result] of Object.entries(results) as [
      keyof DashboardData,
      CollectionResult<unknown>,
    ][]) {
      if (result.error) nextErrors[key] = result.error;
    }

    setData({
      farms: farms.data,
      zones: zones.data,
      cropPlans: cropPlans.data,
      harvests: harvests.data,
      waterResources: waterResources.data,
      inputs: inputs.data,
      inputBatches: inputBatches.data,
      pests: pests.data,
      equipment: equipment.data,
      maintenance: maintenance.data,
      budgets: budgets.data,
      expenses: expenses.data,
      risks: risks.data,
    });
    setResourceErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("Some farm dashboard data could not be loaded.");
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const farmById = useMemo(
    () => new Map(data.farms.map((farm) => [String(farm.id), farm])),
    [data.farms],
  );
  const zoneById = useMemo(
    () => new Map(data.zones.map((zone) => [String(zone.id), zone])),
    [data.zones],
  );
  const cropPlanById = useMemo(
    () => new Map(data.cropPlans.map((plan) => [String(plan.id), plan])),
    [data.cropPlans],
  );
  const inputById = useMemo(
    () => new Map(data.inputs.map((input) => [String(input.id), input])),
    [data.inputs],
  );

  const farmMatches = useCallback(
    (farmId: number | string) =>
      selectedFarmId === "all" || String(farmId) === selectedFarmId,
    [selectedFarmId],
  );
  const visibleFarms = useMemo(
    () => data.farms.filter((farm) => farmMatches(farm.id)),
    [data.farms, farmMatches],
  );
  const visibleZones = useMemo(
    () => data.zones.filter((zone) => farmMatches(zone.farm_id)),
    [data.zones, farmMatches],
  );
  const visiblePlans = useMemo(
    () =>
      data.cropPlans.filter((plan) => {
        const zone = zoneById.get(String(plan.crop_zone_id));
        return zone ? farmMatches(zone.farm_id) : false;
      }),
    [data.cropPlans, farmMatches, zoneById],
  );
  const visibleHarvests = useMemo(
    () =>
      data.harvests.filter((harvest) => {
        const plan = cropPlanById.get(String(harvest.crop_plan_id));
        const zone = plan ? zoneById.get(String(plan.crop_zone_id)) : null;
        return zone ? farmMatches(zone.farm_id) : false;
      }),
    [data.harvests, cropPlanById, farmMatches, zoneById],
  );
  const visibleWaterResources = useMemo(
    () => data.waterResources.filter((resource) => farmMatches(resource.farm_id)),
    [data.waterResources, farmMatches],
  );
  const visibleInputs = useMemo(
    () => data.inputs.filter((input) => farmMatches(input.farm_id)),
    [data.inputs, farmMatches],
  );
  const visibleInputBatches = useMemo(
    () =>
      data.inputBatches.filter((batch) => {
        const input = inputById.get(String(batch.farm_input_id));
        return input ? farmMatches(input.farm_id) : false;
      }),
    [data.inputBatches, farmMatches, inputById],
  );
  const visiblePests = useMemo(
    () => data.pests.filter((pest) => farmMatches(pest.farm_id)),
    [data.pests, farmMatches],
  );
  const visibleEquipment = useMemo(
    () => data.equipment.filter((item) => farmMatches(item.farm_id)),
    [data.equipment, farmMatches],
  );
  const visibleMaintenance = useMemo(
    () => data.maintenance.filter((item) => farmMatches(item.farm_id)),
    [data.maintenance, farmMatches],
  );
  const visibleBudgets = useMemo(
    () =>
      data.budgets.filter(
        (budget) =>
          farmMatches(budget.farm_id) &&
          Number(budget.budget_year) === currentYear,
      ),
    [data.budgets, farmMatches],
  );
  const visibleExpenses = useMemo(
    () =>
      data.expenses.filter(
        (expense) =>
          farmMatches(expense.farm_id) &&
          expense.expense_date.slice(0, 4) === String(currentYear),
      ),
    [data.expenses, farmMatches],
  );
  const visibleRisks = useMemo(
    () => data.risks.filter((risk) => farmMatches(risk.farm_id)),
    [data.risks, farmMatches],
  );

  const lowStockInputs = useMemo(
    () => visibleInputs.filter(isLowStock),
    [visibleInputs],
  );
  const activeCropPlans = useMemo(
    () =>
      visiblePlans.filter(
        (plan) =>
          !["completed", "harvested", "cancelled"].includes(
            normalized(plan.status),
          ),
      ),
    [visiblePlans],
  );
  const upcomingHarvestPlans = useMemo(
    () =>
      activeCropPlans
        .map((plan) => ({
          plan,
          days: daysFromToday(plan.harvest_date),
        }))
        .filter(
          (item): item is { plan: CropPlanRecord; days: number } =>
            item.days !== null && item.days >= 0 && item.days <= 30,
        )
        .sort((left, right) => left.days - right.days),
    [activeCropPlans],
  );
  const openPests = useMemo(
    () =>
      visiblePests.filter((pest) =>
        ["active", "monitoring"].includes(normalized(pest.status || "active")),
      ),
    [visiblePests],
  );
  const activeHighRisks = useMemo(
    () =>
      visibleRisks.filter(
        (risk) =>
          ["critical", "high"].includes(normalized(risk.ranking)) &&
          !["mitigated", "closed"].includes(normalized(risk.status)),
      ),
    [visibleRisks],
  );
  const equipmentIssues = useMemo(
    () =>
      visibleEquipment.filter((item) =>
        ["maintenance", "broken"].includes(
          normalized(item.equipment_condition),
        ),
      ),
    [visibleEquipment],
  );
  const inProgressMaintenance = useMemo(
    () =>
      visibleMaintenance.filter(
        (item) => normalized(item.status) === "in_progress",
      ),
    [visibleMaintenance],
  );
  const harvestsThisYear = visibleHarvests.filter(
    (harvest) =>
      harvest.harvest_date?.slice(0, 4) === String(currentYear),
  ).length;
  const budgetTotals = useMemo(() => {
    const budgetIds = new Set(visibleBudgets.map((budget) => String(budget.id)));
    const total = visibleBudgets.reduce(
      (sum, budget) => sum + numberValue(budget.total_budget),
      0,
    );
    const spent = visibleExpenses
      .filter(
        (expense) =>
          expense.budget_id != null &&
          budgetIds.has(String(expense.budget_id)) &&
          !isEmergencyExpense(expense),
      )
      .reduce((sum, expense) => sum + numberValue(expense.amount), 0);
    return { total, spent, remaining: total - spent };
  }, [visibleBudgets, visibleExpenses]);

  const alerts = useMemo(() => {
    const items: DashboardAlert[] = [];

    if (budgetTotals.remaining < 0) {
      items.push({
        id: "budget-overrun",
        title: "Budget overspend recorded",
        detail: `${formatCurrency(Math.abs(budgetTotals.remaining))} over current-year budget`,
        farmName:
          selectedFarmId === "all"
            ? "All selected farms"
            : farmById.get(selectedFarmId)?.farm_name || "Selected farm",
        href: "/admin/farm/finances",
        priority: 1,
        tone: "critical",
      });
    } else if (
      budgetTotals.total > 0 &&
      budgetTotals.remaining / budgetTotals.total <= 0.1
    ) {
      items.push({
        id: "budget-low",
        title: "Budget nearly used",
        detail: `${formatCurrency(budgetTotals.remaining)} remains`,
        farmName:
          selectedFarmId === "all"
            ? "All selected farms"
            : farmById.get(selectedFarmId)?.farm_name || "Selected farm",
        href: "/admin/farm/finances",
        priority: 4,
        tone: "warning",
      });
    }

    for (const risk of activeHighRisks) {
      items.push({
        id: `risk-${risk.id}`,
        title: `${risk.ranking} risk: ${risk.risk_type}`,
        detail: `${risk.status} · Requires review`,
        farmName: farmById.get(String(risk.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/risk-assessment",
        priority: normalized(risk.ranking) === "critical" ? 1 : 2,
        tone: "critical",
      });
    }
    for (const input of lowStockInputs) {
      items.push({
        id: `input-${input.id}`,
        title: `Low stock: ${input.input_name}`,
        detail: `${currentStock(input)} ${input.input_unit || ""} remaining · Minimum ${numberValue(input.minimum_stock)}`,
        farmName: farmById.get(String(input.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/inputs",
        priority: 3,
        tone: "warning",
      });
    }
    for (const pest of openPests) {
      items.push({
        id: `pest-${pest.id}`,
        title: `Open pest report: ${pest.pest_name}`,
        detail: `Severity: ${pest.pest_severity || "Not recorded"}`,
        farmName: farmById.get(String(pest.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/pest-disease",
        priority: 4,
        tone: "warning",
      });
    }
    for (const item of equipmentIssues) {
      const broken = normalized(item.equipment_condition) === "broken";
      items.push({
        id: `equipment-${item.id}`,
        title: broken
          ? `Equipment unavailable: ${item.equipment_name}`
          : `Maintenance needed: ${item.equipment_name}`,
        detail: `Condition marked ${item.equipment_condition}`,
        farmName: farmById.get(String(item.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/equipment",
        priority: 3,
        tone: "warning",
      });
    }
    for (const maintenance of inProgressMaintenance) {
      items.push({
        id: `maintenance-active-${maintenance.id}`,
        title: `Maintenance in progress: ${maintenance.maintenance_type}`,
        detail: formatDate(maintenance.maintenance_date),
        farmName:
          farmById.get(String(maintenance.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/equipment",
        priority: 5,
        tone: "info",
      });
    }
    for (const maintenance of visibleMaintenance) {
      const status = normalized(maintenance.status);
      const days = daysFromToday(maintenance.maintenance_date);
      if (status !== "scheduled" || days === null || days > 7) {
        continue;
      }
      items.push({
        id: `maintenance-${maintenance.id}`,
        title:
          days < 0
            ? `Scheduled maintenance overdue: ${maintenance.maintenance_type}`
            : `Maintenance scheduled soon: ${maintenance.maintenance_type}`,
        detail:
          days < 0
            ? `Was scheduled for ${formatDate(maintenance.maintenance_date)}`
            : formatDate(maintenance.maintenance_date),
        farmName:
          farmById.get(String(maintenance.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/equipment",
        priority: days < 0 ? 3 : 5,
        tone: days < 0 ? "warning" : "info",
      });
    }
    for (const batch of visibleInputBatches) {
      const days = daysFromToday(batch.expiry_date);
      if (
        numberValue(batch.remaining_quantity) <= 0 ||
        days === null ||
        days > 30
      ) {
        continue;
      }
      const input = inputById.get(String(batch.farm_input_id));
      if (!input) continue;
      items.push({
        id: `batch-${batch.id}`,
        title:
          days < 0
            ? `Expired input stock: ${input.input_name}`
            : `Input batch expiring: ${input.input_name}`,
        detail:
          days < 0
            ? `Expired ${formatDate(batch.expiry_date)}`
            : `Expires ${formatDate(batch.expiry_date)}`,
        farmName: farmById.get(String(input.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/inputs",
        priority: days < 0 ? 3 : 6,
        tone: days < 0 ? "warning" : "info",
      });
    }
    for (const plan of activeCropPlans) {
      const days = daysFromToday(plan.harvest_date);
      if (days === null || days >= 0) continue;
      const zone = zoneById.get(String(plan.crop_zone_id));
      if (!zone) continue;
      items.push({
        id: `harvest-${plan.id}`,
        title: `Harvest date passed: ${plan.crop_name}`,
        detail: `Expected ${formatDate(plan.harvest_date)}`,
        farmName: farmById.get(String(zone.farm_id))?.farm_name || "Farm",
        href: "/admin/farm/crop-planning",
        priority: 3,
        tone: "warning",
      });
    }

    return items.sort((left, right) => left.priority - right.priority);
  }, [
    activeCropPlans,
    activeHighRisks,
    budgetTotals,
    equipmentIssues,
    farmById,
    inProgressMaintenance,
    inputById,
    lowStockInputs,
    openPests,
    visibleInputBatches,
    visibleMaintenance,
    selectedFarmId,
    zoneById,
  ]);

  const metricValue = (
    requiredResources: Array<keyof DashboardData>,
    value: string | number,
  ) =>
    isLoading
      ? "—"
      : requiredResources.some((resource) => resourceErrors[resource])
        ? "Unavailable"
        : value;

  const metrics = [
    {
      label: "Farms",
      value: metricValue(["farms"], visibleFarms.length),
      subtext: "Registered farms",
      icon: <MapPinned size={21} />,
      iconBg: "bg-emerald-50 text-emerald-700",
      badgeText: selectedFarmId === "all" ? "All farms" : "Selected",
    },
    {
      label: "Active Crop Plans",
      value: metricValue(
        ["zones", "cropPlans"],
        activeCropPlans.length,
      ),
      subtext: "Not completed or cancelled",
      icon: <Sprout size={21} />,
      iconBg: "bg-emerald-50 text-emerald-700",
      badgeText: "Production",
    },
    {
      label: "Harvests Recorded YTD",
      value: metricValue(
        ["harvests"],
        harvestsThisYear,
      ),
      subtext: "Harvest records this year",
      icon: <CalendarDays size={21} />,
      iconBg: "bg-sky-50 text-sky-700",
      badgeText: String(currentYear),
    },
    {
      label: "Low-stock Inputs",
      value: metricValue(["inputs"], lowStockInputs.length),
      subtext: "At or below minimum stock",
      icon: <Package size={21} />,
      iconBg: "bg-amber-50 text-amber-700",
      badgeText: "Inventory",
    },
    {
      label: "Open Pest Reports",
      value: metricValue(["pests"], openPests.length),
      subtext: "Active or monitoring",
      icon: <Bug size={21} />,
      iconBg: "bg-amber-50 text-amber-700",
      badgeText: "Crop health",
    },
    {
      label: "Critical / High Risks",
      value: metricValue(["risks"], activeHighRisks.length),
      subtext: "Not mitigated or closed",
      icon: <ShieldAlert size={21} />,
      iconBg: "bg-red-50 text-red-700",
      badgeText: "Risk",
    },
    {
      label: "Equipment Issues",
      value: metricValue(["equipment"], equipmentIssues.length),
      subtext: resourceErrors.maintenance
        ? "Maintenance schedule unavailable"
        : `${inProgressMaintenance.length} maintenance tasks in progress`,
      icon: <Tractor size={21} />,
      iconBg: "bg-orange-50 text-orange-700",
      badgeText: "Operations",
    },
    {
      label: "Budget Remaining",
      value: metricValue(
        ["budgets", "expenses"],
        formatCurrency(budgetTotals.remaining),
      ),
      subtext: isLoading
        ? "Loading current-year budget"
        : resourceErrors.budgets || resourceErrors.expenses
          ? "Budget spending data unavailable"
          : `${formatCurrency(budgetTotals.spent)} spent from current-year budgets`,
      icon: <Wallet size={21} />,
      iconBg: "bg-emerald-50 text-emerald-700",
      badgeText: String(currentYear),
    },
  ];

  const cropsDueSoon = upcomingHarvestPlans.slice(0, 6);
  const errorEntries = Object.entries(resourceErrors) as [
    keyof DashboardData,
    string,
  ][];
  const selectedFarmLabel =
    selectedFarmId === "all"
      ? "All farms"
      : data.farms.find((farm) => String(farm.id) === selectedFarmId)
          ?.farm_name ?? "Select farm";

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#076935]">
            Farm Management
          </p>
          <h1
            className="mt-1 text-2xl font-bold text-gray-900"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            Farm Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Critical operations, risks, and resources across your farms.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="block text-sm font-medium text-gray-700">
            <span>Farm</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Farm: ${selectedFarmLabel}`}
                  className="mt-1 flex w-full min-w-52 items-center justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-left text-sm font-normal text-gray-900 outline-none transition focus-visible:border-[#076935] focus-visible:ring-2 focus-visible:ring-[#076935]/20 data-[state=open]:border-[#076935]"
                >
                  <span className="truncate">{selectedFarmLabel}</span>
                  <ChevronDown
                    size={16}
                    className="shrink-0 text-gray-500"
                    aria-hidden="true"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuRadioGroup
                  value={selectedFarmId}
                  onValueChange={setSelectedFarmId}
                >
                  <DropdownMenuRadioItem
                    value="all"
                    className="focus:bg-[#076935] focus:text-white data-[state=checked]:bg-[#e9f6ef] data-[state=checked]:text-[#076935]"
                  >
                    All farms
                  </DropdownMenuRadioItem>
                  {data.farms.map((farm) => (
                    <DropdownMenuRadioItem
                      key={farm.id}
                      value={String(farm.id)}
                      className="focus:bg-[#076935] focus:text-white data-[state=checked]:bg-[#e9f6ef] data-[state=checked]:text-[#076935]"
                    >
                      {farm.farm_name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Link
            to="/admin/farm/profile"
            style={{ color: "#fff" }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#076935] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#055028]"
          >
            View Farm Profile <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>

      {errorEntries.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="font-semibold">
              Some dashboard data is unavailable. Metrics for those sections
              are marked unavailable.
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="font-semibold text-[#076935] underline disabled:opacity-50"
            >
              Retry
            </button>
          </div>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {errorEntries.map(([key, error]) => (
              <li key={key}>
                {resourceLabels[key]}: {error}
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Priority Alerts
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Items requiring attention across farm operations.
              </p>
            </div>
            <AlertTriangle className="text-amber-600" size={20} />
          </div>
          {isLoading ? (
            <p className="mt-5 text-sm text-gray-500">Loading alerts…</p>
          ) : alerts.length === 0 ? (
            <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
              No active alerts in the data available.
            </p>
          ) : (
            <div className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto">
              {alerts.slice(0, 8).map((alert) => (
                <Link
                  key={alert.id}
                  to={alert.href}
                  className="flex items-start gap-3 rounded-xl border border-gray-100 p-3 transition hover:bg-gray-50"
                >
                  <span
                    className={`mt-0.5 rounded-lg p-2 ${toneClass(alert.tone)}`}
                  >
                    {alert.tone === "critical" ? (
                      <ShieldAlert size={16} />
                    ) : alert.title.includes("Equipment") ? (
                      <Wrench size={16} />
                    ) : (
                      <AlertTriangle size={16} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-gray-900">
                      {alert.title}
                    </span>
                    <span className="mt-1 block text-xs text-gray-500">
                      {alert.farmName} · {alert.detail}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="mt-1 shrink-0 text-gray-400"
                    size={15}
                  />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Upcoming Harvests
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Active crop plans with harvest dates in the next 30 days.
              </p>
            </div>
            <Link
              to="/admin/farm/crop-planning"
              className="text-xs font-bold text-[#076935] hover:underline"
            >
              Crop planning
            </Link>
          </div>
          {isLoading ? (
            <p className="mt-5 text-sm text-gray-500">
              Loading crop schedule…
            </p>
          ) : resourceErrors.cropPlans || resourceErrors.zones ? (
            <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Harvest schedule is unavailable because crop plan or zone data
              could not be loaded.
            </p>
          ) : cropsDueSoon.length === 0 ? (
            <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              No harvests are scheduled in the next 30 days.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {cropsDueSoon.map(({ plan, days }) => {
                const zone = zoneById.get(String(plan.crop_zone_id));
                const farm = zone
                  ? farmById.get(String(zone.farm_id))
                  : undefined;
                return (
                  <div
                    key={plan.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-lg bg-emerald-50 p-2 text-[#076935]">
                        <Sprout size={17} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {plan.crop_name}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {farm?.farm_name || "Farm"} · {zone?.zone_name || "Zone"}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-right">
                      <span className="block text-xs font-semibold text-gray-700">
                        {formatDate(plan.harvest_date)}
                      </span>
                      <span className="text-xs text-[#076935]">
                        {days === 0 ? "Today" : `In ${days} days`}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">Crop Zones</h2>
              <p className="mt-1 text-xs text-gray-500">
                Active production areas across the selected farms.
              </p>
            </div>
            <Link
              to="/admin/farm/profile"
              className="text-xs font-bold text-[#076935] hover:underline"
            >
              Manage land
            </Link>
          </div>
          {isLoading ? (
            <p className="mt-5 text-sm text-gray-500">Loading crop zones…</p>
          ) : resourceErrors.zones ? (
            <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Crop zone data is unavailable.
            </p>
          ) : visibleZones.length === 0 ? (
            <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              No crop zones are registered for this selection.
            </p>
          ) : (
            <div className="mt-4 max-h-[24rem] space-y-2 overflow-y-auto">
              {visibleZones.map((zone) => {
                const zonePlans = visiblePlans.filter(
                  (plan) => String(plan.crop_zone_id) === String(zone.id),
                );
                return (
                  <div
                    key={zone.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-lg bg-emerald-50 p-2 text-[#076935]">
                        <Sprout size={17} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {zone.zone_name}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {farmById.get(String(zone.farm_id))?.farm_name ||
                            "Farm unavailable"}
                          {zonePlans.length > 0
                            ? ` · ${zonePlans.map((plan) => plan.crop_name).join(", ")}`
                            : " · No crop plan"}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-gray-600">
                      {zone.zone_size == null
                        ? "Area not set"
                        : `${numberValue(zone.zone_size)} ha`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Water Resources
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Registered irrigation sources.
              </p>
            </div>
            <Droplets className="text-sky-600" size={20} />
          </div>
          {isLoading ? (
            <p className="mt-5 text-sm text-gray-500">
              Loading water resources…
            </p>
          ) : resourceErrors.waterResources ? (
            <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Water resource data is unavailable.
            </p>
          ) : visibleWaterResources.length === 0 ? (
            <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              No water resources are registered for this selection.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {visibleWaterResources.slice(0, 6).map((resource) => (
                <div key={resource.id} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Droplets size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {resource.source_name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {resource.source_type || "Source type not set"}
                      {resource.capacity != null
                        ? ` · ${resource.capacity}`
                        : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Link
            to="/admin/farm/profile"
            className="mt-5 inline-flex text-xs font-bold text-[#076935] hover:underline"
          >
            View farm details
          </Link>
        </section>
      </div>

      {isLoading && (
        <p className="text-center text-xs text-gray-400">
          Refreshing farm management data…
        </p>
      )}
    </div>
  );
}
