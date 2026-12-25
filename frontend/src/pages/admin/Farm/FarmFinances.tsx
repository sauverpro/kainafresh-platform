import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CirclePlus,
  ClipboardList,
  Eye,
  LoaderCircle,
  Pencil,
  ReceiptText,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPost, apiPut } from "../../../api/client";
import Modal from "../../../components/ui/Modal";
import { usePageTitle } from "../../../hooks/usePageTitle";
import HarvestDeliveriesModal from "./HarvestDeliveriesModal";
import {
  BuyerCategoryFields,
  DeliveryFields,
  DeliveryStatusBadge,
} from "./SaleDetailFields";
import {
  deliveryFromRecord,
  emptyBuyerCategory,
  emptyDelivery,
  hasAnyDelivery,
} from "./saleDetails";
import type {
  BuyerCategory,
  DeliveryDetails,
  DeliveryRecord,
} from "./saleDetails";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
  farm_location?: string | null;
}

interface BudgetRecord {
  id: number | string;
  farm_id: number | string;
  budget_year: number | string;
  budget_name: string;
  total_budget: number | string;
  allocated_inputs: number | string;
  allocated_seeds: number | string;
  allocated_organic_manure: number | string;
  allocated_fertilizer: number | string;
  allocated_pesticides: number | string;
  allocated_fungicides: number | string;
  allocated_labor: number | string;
  allocated_equipment: number | string;
  allocated_other: number | string;
  allocated_insurance: number | string;
  allocated_training_visits: number | string;
  allocated_irrigation: number | string;
  allocated_mulching: number | string;
}

interface ExpenseRecord {
  id: number | string;
  farm_id: number | string;
  budget_id?: number | string | null;
  is_emergency?: boolean | number | string;
  emergency_reason?: string | null;
  employee_id?: number | string | null;
  labor_name?: string | null;
  salary_reference?: number | string | null;
  expense_date: string;
  category: string;
  amount: number | string;
  payment_method: string;
  supplier_name?: string | null;
  receipt_number?: string | null;
  description: string;
}

interface RevenueRecord extends DeliveryRecord {
  id: number | string;
  farm_id: number | string;
  harvest_id?: number | string | null;
  customer_id?: number | string | null;
  farm_customer_id?: number | string | null;
  revenue_date: string;
  sale_description: string;
  quantity_sold: number | string;
  unit_price: number | string;
  total_amount: number | string;
  recalled_quantity?: number | string | null;
  replaced_quantity?: number | string | null;
  refund_amount?: number | string | null;
  net_amount?: number | string | null;
  payment_method: string;
  invoice_number?: string | null;
}

interface HarvestRecord {
  id: number | string;
  crop_plan_id: number | string;
  harvest_date: string;
  harvested_yield?: number | string | null;
  harvest_quantity?: number | string | null;
  harvest_unit?: string | null;
  yield_unit?: string | null;
}

interface CropPlanRecord {
  id: number | string;
  crop_zone_id: number | string;
  crop_name: string;
}

interface CropZoneRecord {
  id: number | string;
  farm_id: number | string;
  zone_name: string;
}

interface CustomerRecord {
  id: number | string;
  first_name: string;
  last_name: string;
  email?: string | null;
  phone?: string | null;
}

interface FarmCustomerRecord {
  id: number | string;
  farm_id: number | string;
  full_name: string;
  phone: string;
  email?: string | null;
  buyer_market?: string | null;
  buyer_type?: string | null;
}

interface EmployeeRecord {
  id: number | string;
  fullname: string;
  salary_rwf?: number | string | null;
  job_title?: string | null;
  status?: string | null;
}

interface BudgetForm {
  farm_id: string;
  budget_year: string;
  budget_name: string;
  total_budget: string;
  allocated_inputs: string;
  allocated_seeds: string;
  allocated_organic_manure: string;
  allocated_fertilizer: string;
  allocated_pesticides: string;
  allocated_fungicides: string;
  allocated_labor: string;
  allocated_equipment: string;
  allocated_other: string;
  allocated_insurance: string;
  allocated_training_visits: string;
  allocated_irrigation: string;
  allocated_mulching: string;
}

interface ExpenseForm {
  farm_id: string;
  budget_id: string;
  is_emergency: boolean;
  emergency_reason: string;
  employee_id: string;
  labor_type: "employee" | "other";
  labor_name: string;
  salary_reference: string;
  expense_date: string;
  category: string;
  amount: string;
  payment_method: string;
  supplier_name: string;
  receipt_number: string;
  description: string;
}

interface RevenueForm extends BuyerCategory, DeliveryDetails {
  farm_id: string;
  harvest_id: string;
  customer_reference: string;
  new_customer_name: string;
  new_customer_phone: string;
  new_customer_email: string;
  revenue_date: string;
  sale_description: string;
  quantity_sold: string;
  unit_price: string;
  payment_method: string;
  invoice_number: string;
}

type FinanceTab = "budgets" | "expenses" | "revenues";
type RecordKind = FinanceTab;

const inputBudgetAllocations = [
  {
    field: "allocated_seeds",
    category: "Seeds/Seedlings",
    label: "Seeds/seedlings",
  },
  {
    field: "allocated_organic_manure",
    category: "Organic Manure/Compost",
    label: "Organic manure/compost",
  },
  {
    field: "allocated_fertilizer",
    category: "Fertilizer",
    label: "Fertilizer",
  },
  {
    field: "allocated_pesticides",
    category: "Pesticides",
    label: "Pesticides",
  },
  {
    field: "allocated_fungicides",
    category: "Fungicides",
    label: "Fungicides",
  },
] as const;
const additionalBudgetAllocations = [
  {
    field: "allocated_insurance",
    category: "Insurance",
    label: "Allocated for Insurance (RWF)",
  },
  {
    field: "allocated_training_visits",
    category: "Training/Visits",
    label: "Allocated for Training/Visits (RWF)",
  },
  {
    field: "allocated_irrigation",
    category: "Irrigation",
    label: "Allocated for Irrigation (RWF)",
  },
  {
    field: "allocated_mulching",
    category: "Mulching",
    label: "Allocated for Mulching (gusasira imyaka) (RWF)",
  },
] as const;
const inputExpenseCategories: string[] = inputBudgetAllocations.map(
  ({ category }) => category,
);
const expenseCategories = [
  "Labor",
  "Inputs",
  ...inputExpenseCategories,
  ...additionalBudgetAllocations.map(({ category }) => category),
  "Equipment",
  "Utilities",
  "Other",
];
const paymentMethods = [
  "Cash",
  "Bank Transfer",
  "Mobile Money",
  "Card",
  "Credit",
  "Other",
];
const expenseColors: Record<string, string> = {
  Labor: "#076935",
  Inputs: "#f59e0b",
  "Seeds/Seedlings": "#f59e0b",
  "Organic Manure/Compost": "#a3a3a3",
  Fertilizer: "#eab308",
  Pesticides: "#ef4444",
  Fungicides: "#8b5cf6",
  Insurance: "#6366f1",
  "Training/Visits": "#14b8a6",
  Irrigation: "#0ea5e9",
  Mulching: "#84cc16",
  Equipment: "#0ea5e9",
  Utilities: "#64748b",
  Other: "#a3a3a3",
};
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935] disabled:cursor-not-allowed disabled:bg-gray-50";

function todayDate(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function currentYear(): string {
  return String(new Date().getFullYear());
}

function numberValue(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isEmergencyExpense(
  value: boolean | number | string | null | undefined,
): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

function formatRwf(value: number | string | null | undefined): string {
  return `RWF ${new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 0,
  }).format(numberValue(value))}`;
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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function budgetAllocationForCategory(
  budget: BudgetRecord,
  category: string,
): number {
  const inputAllocation = inputBudgetAllocations.find(
    (allocation) => allocation.category === category,
  );
  if (inputAllocation) {
    return numberValue(budget[inputAllocation.field]);
  }
  const additionalAllocation = additionalBudgetAllocations.find(
    (allocation) => allocation.category === category,
  );
  if (additionalAllocation) {
    return numberValue(budget[additionalAllocation.field]);
  }

  switch (category) {
    case "Labor":
      return numberValue(budget.allocated_labor);
    case "Inputs":
      return numberValue(budget.allocated_inputs);
    case "Equipment":
      return numberValue(budget.allocated_equipment);
    default:
      return numberValue(budget.allocated_other);
  }
}

function budgetCategorySpent(
  expenses: ExpenseRecord[],
  budgetId: number | string,
  category: string,
  excludingExpenseId?: number | string | null,
): number {
  return expenses
    .filter((expense) => {
      const matchesCategory =
        category === "Inputs"
          ? ["Inputs", ...inputExpenseCategories].includes(expense.category)
          : ["Utilities", "Other"].includes(category)
            ? ["Utilities", "Other"].includes(expense.category)
            : expense.category === category;

      return (
        String(expense.budget_id) === String(budgetId) &&
        matchesCategory &&
        !isEmergencyExpense(expense.is_emergency) &&
        (excludingExpenseId == null ||
          String(expense.id) !== String(excludingExpenseId))
      );
    })
    .reduce((total, expense) => total + numberValue(expense.amount), 0);
}

function createBudgetForm(): BudgetForm {
  return {
    farm_id: "",
    budget_year: currentYear(),
    budget_name: "",
    total_budget: "",
    allocated_inputs: "0",
    allocated_seeds: "0",
    allocated_organic_manure: "0",
    allocated_fertilizer: "0",
    allocated_pesticides: "0",
    allocated_fungicides: "0",
    allocated_labor: "0",
    allocated_equipment: "0",
    allocated_other: "0",
    allocated_insurance: "0",
    allocated_training_visits: "0",
    allocated_irrigation: "0",
    allocated_mulching: "0",
  };
}

function createExpenseForm(): ExpenseForm {
  return {
    farm_id: "",
    budget_id: "",
    is_emergency: false,
    emergency_reason: "",
    employee_id: "",
    labor_type: "employee",
    labor_name: "",
    salary_reference: "",
    expense_date: todayDate(),
    category: "Labor",
    amount: "",
    payment_method: "Cash",
    supplier_name: "",
    receipt_number: "",
    description: "",
  };
}

/** Sale amount left after refunds for recalled produce. */
function netRevenue(revenue: RevenueRecord): number {
  return numberValue(revenue.net_amount ?? revenue.total_amount);
}

function createRevenueForm(): RevenueForm {
  return {
    farm_id: "",
    harvest_id: "",
    customer_reference: "",
    new_customer_name: "",
    new_customer_phone: "",
    new_customer_email: "",
    revenue_date: todayDate(),
    sale_description: "",
    quantity_sold: "",
    unit_price: "",
    payment_method: "Cash",
    invoice_number: "",
    ...emptyBuyerCategory(),
    ...emptyDelivery(),
  };
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-sm font-medium text-gray-700 ${className}`}>
      {label}
      {children}
    </label>
  );
}

export default function FarmFinances() {
  usePageTitle("farm-finances", "Farm Finances");

  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [revenues, setRevenues] = useState<RevenueRecord[]>([]);
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [cropZones, setCropZones] = useState<CropZoneRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [farmCustomers, setFarmCustomers] = useState<FarmCustomerRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [employeesLoadAttempted, setEmployeesLoadAttempted] = useState(false);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [employeeLoadError, setEmployeeLoadError] = useState<string | null>(
    null,
  );
  const [customerLoadError, setCustomerLoadError] = useState<string | null>(
    null,
  );

  const [selectedYear, setSelectedYear] = useState(currentYear());
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [activeTab, setActiveTab] = useState<FinanceTab>("budgets");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeForm, setActiveForm] = useState<RecordKind | null>(null);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [viewedBudget, setViewedBudget] = useState<BudgetRecord | null>(null);
  const [budgetForm, setBudgetForm] = useState<BudgetForm>(createBudgetForm);
  const [expenseForm, setExpenseForm] =
    useState<ExpenseForm>(createExpenseForm);
  const [deliveryRevenueId, setDeliveryRevenueId] = useState<
    number | string | null
  >(null);
  const [revenueForm, setRevenueForm] =
    useState<RevenueForm>(createRevenueForm);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        farmResponse,
        budgetResponse,
        expenseResponse,
        revenueResponse,
        harvestResponse,
        planResponse,
        zoneResponse,
        farmCustomerResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<BudgetRecord[]>>("/api/farm-budgets"),
        apiGet<ApiResponse<ExpenseRecord[]>>("/api/farm-expenses"),
        apiGet<ApiResponse<RevenueRecord[]>>("/api/farm-revenues"),
        apiGet<ApiResponse<HarvestRecord[]>>("/api/harvests"),
        apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
        apiGet<ApiResponse<CropZoneRecord[]>>("/api/crop-zones"),
        apiGet<ApiResponse<FarmCustomerRecord[]>>("/api/farm-customers"),
      ]);
      if (
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !budgetResponse.success ||
        !Array.isArray(budgetResponse.data) ||
        !expenseResponse.success ||
        !Array.isArray(expenseResponse.data) ||
        !revenueResponse.success ||
        !Array.isArray(revenueResponse.data) ||
        !harvestResponse.success ||
        !Array.isArray(harvestResponse.data) ||
        !planResponse.success ||
        !Array.isArray(planResponse.data) ||
        !zoneResponse.success ||
        !Array.isArray(zoneResponse.data) ||
        !farmCustomerResponse.success ||
        !Array.isArray(farmCustomerResponse.data)
      ) {
        throw new Error("Farm finance records could not be loaded.");
      }

      setFarms(farmResponse.data);
      setBudgets(budgetResponse.data);
      setExpenses(expenseResponse.data);
      setRevenues(revenueResponse.data);
      setHarvests(harvestResponse.data);
      setCropPlans(planResponse.data);
      setCropZones(zoneResponse.data);
      setFarmCustomers(farmCustomerResponse.data);

      try {
        const customerResponse =
          await apiGet<ApiResponse<CustomerRecord[]>>("/api/customers");
        if (!customerResponse.success || !Array.isArray(customerResponse.data)) {
          throw new Error(
            customerResponse.message || "Customer records could not be loaded.",
          );
        }
        setCustomers(customerResponse.data);
        setCustomerLoadError(null);
      } catch (error) {
        const message = errorMessage(error);
        setCustomers([]);
        // Farm managers have no access to registered customers by design.
        const status = (error as { status?: number }).status;
        setCustomerLoadError(status === 403 ? null : message);
      }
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

  const loadEmployees = useCallback(
    async (force = false) => {
      if ((!force && employeesLoadAttempted) || isLoadingEmployees) return;
      setEmployeesLoadAttempted(true);
      setIsLoadingEmployees(true);
      setEmployeeLoadError(null);
      try {
        const response =
          await apiGet<ApiResponse<EmployeeRecord[]>>("/api/employees");
        if (!response.success || !Array.isArray(response.data)) {
          throw new Error(
            response.message || "Employee salary records could not be loaded.",
          );
        }
        setEmployees(response.data);
      } catch (error) {
        const message = errorMessage(error);
        setEmployeeLoadError(message);
        toast.error(message);
      } finally {
        setIsLoadingEmployees(false);
      }
    },
    [employeesLoadAttempted, isLoadingEmployees],
  );

  useEffect(() => {
    if (activeForm === "expenses" && expenseForm.category === "Labor") {
      void loadEmployees();
    }
  }, [activeForm, expenseForm.category, loadEmployees]);

  const farmById = useMemo(
    () => new Map(farms.map((farm) => [String(farm.id), farm])),
    [farms],
  );
  const planById = useMemo(
    () => new Map(cropPlans.map((plan) => [String(plan.id), plan])),
    [cropPlans],
  );
  const zoneById = useMemo(
    () => new Map(cropZones.map((zone) => [String(zone.id), zone])),
    [cropZones],
  );
  const harvestById = useMemo(
    () => new Map(harvests.map((harvest) => [String(harvest.id), harvest])),
    [harvests],
  );
  const customerById = useMemo(
    () => new Map(customers.map((customer) => [String(customer.id), customer])),
    [customers],
  );
  const farmCustomerById = useMemo(
    () =>
      new Map(
        farmCustomers.map((customer) => [String(customer.id), customer]),
      ),
    [farmCustomers],
  );
  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [String(employee.id), employee])),
    [employees],
  );
  const budgetById = useMemo(
    () => new Map(budgets.map((budget) => [String(budget.id), budget])),
    [budgets],
  );

  const yearOptions = useMemo(() => {
    const years = new Set([currentYear()]);
    budgets.forEach((budget) => years.add(String(budget.budget_year)));
    expenses.forEach((expense) => years.add(expense.expense_date.slice(0, 4)));
    revenues.forEach((revenue) => years.add(revenue.revenue_date.slice(0, 4)));
    return [...years].sort((left, right) => Number(right) - Number(left));
  }, [budgets, expenses, revenues]);

  const visibleBudgets = useMemo(
    () =>
      budgets.filter(
        (budget) =>
          String(budget.budget_year) === selectedYear &&
          (selectedFarmId === "all" ||
            String(budget.farm_id) === selectedFarmId),
      ),
    [budgets, selectedFarmId, selectedYear],
  );
  const visibleExpenses = useMemo(
    () =>
      expenses
        .filter(
          (expense) =>
            expense.expense_date.slice(0, 4) === selectedYear &&
            (selectedFarmId === "all" ||
              String(expense.farm_id) === selectedFarmId),
        )
        .sort((left, right) => right.expense_date.localeCompare(left.expense_date)),
    [expenses, selectedFarmId, selectedYear],
  );
  const visibleRevenues = useMemo(
    () =>
      revenues
        .filter(
          (revenue) =>
            revenue.revenue_date.slice(0, 4) === selectedYear &&
            (selectedFarmId === "all" ||
              String(revenue.farm_id) === selectedFarmId),
        )
        .sort((left, right) => right.revenue_date.localeCompare(left.revenue_date)),
    [revenues, selectedFarmId, selectedYear],
  );

  const summary = useMemo(() => {
    const totalRevenue = visibleRevenues.reduce(
      (total, revenue) => total + netRevenue(revenue),
      0,
    );
    const budgetedExpenses = visibleExpenses
      .filter(
        (expense) =>
          Boolean(expense.budget_id) &&
          !isEmergencyExpense(expense.is_emergency),
      )
      .reduce((total, expense) => total + numberValue(expense.amount), 0);
    const emergencyExpenses = visibleExpenses
      .filter((expense) => isEmergencyExpense(expense.is_emergency))
      .reduce((total, expense) => total + numberValue(expense.amount), 0);
    const unbudgetedExpenses = visibleExpenses
      .filter(
        (expense) =>
          !expense.budget_id &&
          !isEmergencyExpense(expense.is_emergency),
      )
      .reduce((total, expense) => total + numberValue(expense.amount), 0);
    const totalBudget = visibleBudgets.reduce(
      (total, budget) => total + numberValue(budget.total_budget),
      0,
    );
    const totalRefunds = visibleRevenues.reduce(
      (total, revenue) => total + numberValue(revenue.refund_amount),
      0,
    );
    return {
      totalRevenue,
      totalRefunds,
      budgetedExpenses,
      emergencyExpenses,
      unbudgetedExpenses,
      totalBudget,
      budgetRemaining: totalBudget - budgetedExpenses,
    };
  }, [visibleBudgets, visibleExpenses, visibleRevenues]);

  const monthlyData = useMemo(
    () =>
      Array.from({ length: 12 }, (_, monthIndex) => {
        const monthNumber = String(monthIndex + 1).padStart(2, "0");
        const monthKey = `${selectedYear}-${monthNumber}`;
        const month = new Date(Number(selectedYear), monthIndex, 1)
          .toLocaleString(undefined, { month: "short" });
        return {
          month,
          revenue: visibleRevenues
            .filter((revenue) => revenue.revenue_date.startsWith(monthKey))
            .reduce(
              (total, revenue) => total + netRevenue(revenue),
              0,
            ),
          budgetedExpenses: visibleExpenses
            .filter(
              (expense) =>
                expense.expense_date.startsWith(monthKey) &&
                Boolean(expense.budget_id) &&
                !isEmergencyExpense(expense.is_emergency),
            )
            .reduce(
              (total, expense) => total + numberValue(expense.amount),
              0,
            ),
          emergencyExpenses: visibleExpenses
            .filter(
              (expense) =>
                expense.expense_date.startsWith(monthKey) &&
                isEmergencyExpense(expense.is_emergency),
            )
            .reduce(
              (total, expense) => total + numberValue(expense.amount),
              0,
            ),
          unbudgetedExpenses: visibleExpenses
            .filter((expense) => expense.expense_date.startsWith(monthKey))
            .filter(
              (expense) =>
                !expense.budget_id &&
                !isEmergencyExpense(expense.is_emergency),
            )
            .reduce(
              (total, expense) => total + numberValue(expense.amount),
              0,
            ),
        };
      }),
    [selectedYear, visibleExpenses, visibleRevenues],
  );

  const expenseBreakdown = useMemo(
    () =>
      expenseCategories
        .map((category) => ({
          name: category,
          value: visibleExpenses
            .filter((expense) => expense.category === category)
            .reduce((total, expense) => total + numberValue(expense.amount), 0),
        }))
        .filter((item) => item.value > 0),
    [visibleExpenses],
  );

  const filteredHarvests = useMemo(
    () =>
      harvests.filter((harvest) => {
        const plan = planById.get(String(harvest.crop_plan_id));
        const zone = plan ? zoneById.get(String(plan.crop_zone_id)) : null;
        return (
          zone &&
          (revenueForm.farm_id === "" ||
            String(zone.farm_id) === revenueForm.farm_id)
        );
      }),
    [harvests, planById, revenueForm.farm_id, zoneById],
  );
  const budgetsForExpenseFarm = useMemo(
    () =>
      budgets
        .filter(
          (budget) =>
            String(budget.farm_id) === expenseForm.farm_id &&
            String(budget.budget_year) === expenseForm.expense_date.slice(0, 4),
        )
        .map((budget) => ({
          budget,
          allocated: budgetAllocationForCategory(budget, expenseForm.category),
          spent: budgetCategorySpent(
            expenses,
            budget.id,
            expenseForm.category,
            editingId,
          ),
        })),
    [
      budgets,
      editingId,
      expenseForm.category,
      expenseForm.expense_date,
      expenseForm.farm_id,
      expenses,
    ],
  );
  const revenueTotal =
    numberValue(revenueForm.quantity_sold) *
    numberValue(revenueForm.unit_price);
  const selectedRevenueHarvest = revenueForm.harvest_id
    ? harvestById.get(revenueForm.harvest_id)
    : null;
  const revenueUnit =
    selectedRevenueHarvest?.harvest_unit ||
    selectedRevenueHarvest?.yield_unit ||
    "kg";
  const deliveryRevenue = revenues.find(
    (revenue) => String(revenue.id) === String(deliveryRevenueId),
  );
  const deliveryHarvest = deliveryRevenue?.harvest_id
    ? harvestById.get(String(deliveryRevenue.harvest_id))
    : undefined;
  const deliveryFarmCustomer = farmCustomerById.get(
    String(deliveryRevenue?.farm_customer_id),
  );
  const deliveryCustomer = customerById.get(
    String(deliveryRevenue?.customer_id),
  );
  const editedRevenue = editingId
    ? revenues.find((revenue) => String(revenue.id) === String(editingId))
    : undefined;
  // Older sales may stay without delivery details; new customer sales may not.
  const requiresDelivery =
    revenueForm.customer_reference === "new" ||
    (!editingId && revenueForm.customer_reference !== "") ||
    Boolean(editedRevenue?.delivery_date) ||
    hasAnyDelivery(revenueForm);
  const selectedLaborEmployee = employeeById.get(expenseForm.employee_id);
  const selectedExpenseBudget = budgetsForExpenseFarm.find(
    ({ budget }) => String(budget.id) === expenseForm.budget_id,
  );
  const selectedBudgetRemaining = selectedExpenseBudget
    ? selectedExpenseBudget.allocated - selectedExpenseBudget.spent
    : null;
  const selectedInputsRemaining =
    selectedExpenseBudget &&
    inputExpenseCategories.includes(expenseForm.category)
      ? numberValue(selectedExpenseBudget.budget.allocated_inputs) -
        budgetCategorySpent(
          expenses,
          selectedExpenseBudget.budget.id,
          "Inputs",
          editingId,
        )
      : null;
  const expenseExceedsAllocation =
    !expenseForm.is_emergency &&
    selectedBudgetRemaining !== null &&
    (numberValue(expenseForm.amount) > selectedBudgetRemaining ||
      (selectedInputsRemaining !== null &&
        numberValue(expenseForm.amount) > selectedInputsRemaining));

  const closeForm = () => {
    setActiveForm(null);
    setEditingId(null);
    setBudgetForm(createBudgetForm());
    setExpenseForm(createExpenseForm());
    setRevenueForm(createRevenueForm());
  };

  const openNewForm = (kind: RecordKind) => {
    setEditingId(null);
    const formFarmId = selectedFarmId === "all" ? "" : selectedFarmId;
    setBudgetForm({
      ...createBudgetForm(),
      farm_id: formFarmId,
      budget_year: selectedYear,
    });
    setExpenseForm({ ...createExpenseForm(), farm_id: formFarmId });
    setRevenueForm({ ...createRevenueForm(), farm_id: formFarmId });
    setActiveForm(kind);
  };

  const openBudgetEdit = (budget: BudgetRecord) => {
    setEditingId(budget.id);
    setBudgetForm({
      farm_id: String(budget.farm_id),
      budget_year: String(budget.budget_year),
      budget_name: budget.budget_name,
      total_budget: String(budget.total_budget),
      allocated_inputs: String(budget.allocated_inputs),
      allocated_seeds: String(budget.allocated_seeds ?? 0),
      allocated_organic_manure: String(budget.allocated_organic_manure ?? 0),
      allocated_fertilizer: String(budget.allocated_fertilizer ?? 0),
      allocated_pesticides: String(budget.allocated_pesticides ?? 0),
      allocated_fungicides: String(budget.allocated_fungicides ?? 0),
      allocated_labor: String(budget.allocated_labor),
      allocated_equipment: String(budget.allocated_equipment),
      allocated_other: String(budget.allocated_other),
      allocated_insurance: String(budget.allocated_insurance ?? 0),
      allocated_training_visits: String(budget.allocated_training_visits ?? 0),
      allocated_irrigation: String(budget.allocated_irrigation ?? 0),
      allocated_mulching: String(budget.allocated_mulching ?? 0),
    });
    setActiveForm("budgets");
  };

  const openExpenseEdit = (expense: ExpenseRecord) => {
    setEditingId(expense.id);
    setExpenseForm({
      farm_id: String(expense.farm_id),
      budget_id: expense.budget_id ? String(expense.budget_id) : "",
      is_emergency: isEmergencyExpense(expense.is_emergency),
      emergency_reason: expense.emergency_reason || "",
      employee_id: expense.employee_id ? String(expense.employee_id) : "",
      labor_type: expense.employee_id ? "employee" : "other",
      labor_name: expense.labor_name || "",
      salary_reference:
        expense.salary_reference == null ? "" : String(expense.salary_reference),
      expense_date: expense.expense_date.slice(0, 10),
      category: expense.category,
      amount: String(expense.amount),
      payment_method: expense.payment_method,
      supplier_name: expense.supplier_name || "",
      receipt_number: expense.receipt_number || "",
      description: expense.description,
    });
    setActiveForm("expenses");
  };

  const openRevenueEdit = (revenue: RevenueRecord) => {
    setEditingId(revenue.id);
    setRevenueForm({
      farm_id: String(revenue.farm_id),
      harvest_id: revenue.harvest_id ? String(revenue.harvest_id) : "",
      customer_reference: revenue.customer_id
        ? `registered:${revenue.customer_id}`
        : revenue.farm_customer_id
          ? `farm:${revenue.farm_customer_id}`
          : "",
      new_customer_name: "",
      new_customer_phone: "",
      new_customer_email: "",
      revenue_date: revenue.revenue_date.slice(0, 10),
      sale_description: revenue.sale_description,
      quantity_sold: String(revenue.quantity_sold),
      unit_price: String(revenue.unit_price),
      payment_method: revenue.payment_method,
      invoice_number: revenue.invoice_number || "",
      ...emptyBuyerCategory(),
      ...deliveryFromRecord(revenue),
    });
    setActiveForm("revenues");
  };

  const saveBudget = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const allocations = [
      budgetForm.allocated_inputs,
      budgetForm.allocated_labor,
      budgetForm.allocated_equipment,
      budgetForm.allocated_other,
      ...additionalBudgetAllocations.map(({ field }) => budgetForm[field]),
    ].reduce((total, amount) => total + numberValue(amount), 0);
    const inputBreakdown = inputBudgetAllocations.reduce(
      (total, { field }) => total + numberValue(budgetForm[field]),
      0,
    );
    if (inputBreakdown > numberValue(budgetForm.allocated_inputs) + 0.001) {
      toast.error("Input item allocations cannot exceed the Inputs allocation.");
      return;
    }
    if (allocations > numberValue(budgetForm.total_budget)) {
      toast.error("Allocated funds cannot exceed the total budget.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...budgetForm,
        farm_id: Number(budgetForm.farm_id),
        budget_year: Number(budgetForm.budget_year),
      };
      const response = editingId
        ? await apiPut<ApiResponse<BudgetRecord>>(
            `/api/farm-budgets/${editingId}`,
            payload,
          )
        : await apiPost<ApiResponse<BudgetRecord>>("/api/farm-budgets", payload);
      if (!response.success || !response.data) {
        throw new Error(response.message || "Budget could not be saved.");
      }
      toast.success(editingId ? "Budget updated." : "Budget created.");
      closeForm();
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const saveExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (expenseForm.is_emergency) {
      if (!expenseForm.emergency_reason.trim()) {
        toast.error("Add a reason for this emergency expense.");
        return;
      }
    } else {
      if (!expenseForm.budget_id) {
        toast.error("Select an activity budget for this expense.");
        return;
      }
      const selectedBudget = budgetsForExpenseFarm.find(
        ({ budget }) => String(budget.id) === expenseForm.budget_id,
      );
      if (!selectedBudget) {
        toast.error("Select a budget for the same farm and expense year.");
        return;
      }
      const remaining =
        selectedBudget.allocated - selectedBudget.spent;
      if (numberValue(expenseForm.amount) > remaining) {
        toast.error(
          `This expense exceeds the remaining ${expenseForm.category} allocation of ${formatRwf(Math.max(remaining, 0))}.`,
        );
        return;
      }
      if (inputExpenseCategories.includes(expenseForm.category)) {
        const inputsRemaining =
          numberValue(selectedBudget.budget.allocated_inputs) -
          budgetCategorySpent(
            expenses,
            selectedBudget.budget.id,
            "Inputs",
            editingId,
          );
        if (numberValue(expenseForm.amount) > inputsRemaining) {
          toast.error(
            `This expense exceeds the remaining overall Inputs allocation of ${formatRwf(Math.max(inputsRemaining, 0))}.`,
          );
          return;
        }
      }
    }

    setIsSaving(true);
    try {
      const payload = {
        ...expenseForm,
        farm_id: Number(expenseForm.farm_id),
        budget_id: expenseForm.is_emergency
          ? null
          : expenseForm.budget_id
          ? Number(expenseForm.budget_id)
          : null,
        amount: Number(expenseForm.amount),
      };
      const response = editingId
        ? await apiPut<ApiResponse<ExpenseRecord>>(
            `/api/farm-expenses/${editingId}`,
            payload,
          )
        : await apiPost<ApiResponse<ExpenseRecord>>(
            "/api/farm-expenses",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(response.message || "Expense could not be saved.");
      }
      toast.success(editingId ? "Expense updated." : "Expense recorded.");
      closeForm();
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const saveRevenue = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        ...revenueForm,
        farm_id: Number(revenueForm.farm_id),
        harvest_id: revenueForm.harvest_id
          ? Number(revenueForm.harvest_id)
          : null,
        customer_id: revenueForm.customer_reference.startsWith("registered:")
          ? Number(revenueForm.customer_reference.slice("registered:".length))
          : null,
        farm_customer_id: revenueForm.customer_reference.startsWith("farm:")
          ? Number(revenueForm.customer_reference.slice("farm:".length))
          : null,
        new_customer:
          revenueForm.customer_reference === "new"
            ? {
                full_name: revenueForm.new_customer_name,
                phone: revenueForm.new_customer_phone,
                email: revenueForm.new_customer_email,
                buyer_market: revenueForm.buyer_market,
                buyer_type: revenueForm.buyer_type,
              }
            : null,
        quantity_sold: Number(revenueForm.quantity_sold),
        unit_price: Number(revenueForm.unit_price),
      };
      const response = editingId
        ? await apiPut<ApiResponse<RevenueRecord>>(
            `/api/farm-revenues/${editingId}`,
            payload,
          )
        : await apiPost<ApiResponse<RevenueRecord>>(
            "/api/farm-revenues",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(response.message || "Revenue could not be saved.");
      }
      toast.success(editingId ? "Revenue updated." : "Revenue recorded.");
      closeForm();
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteRecord = async (kind: RecordKind, id: number | string) => {
    const labels: Record<RecordKind, string> = {
      budgets: "budget",
      expenses: "expense",
      revenues: "revenue record",
    };
    if (!window.confirm(`Delete this ${labels[kind]}? This cannot be undone.`)) {
      return;
    }
    const endpoint = {
      budgets: "farm-budgets",
      expenses: "farm-expenses",
      revenues: "farm-revenues",
    }[kind];
    try {
      const response = await apiDelete<ApiResponse<never>>(
        `/api/${endpoint}/${id}`,
      );
      if (!response.success) {
        throw new Error(
          response.message || `The ${labels[kind]} could not be deleted.`,
        );
      }
      toast.success(`${labels[kind][0].toUpperCase()}${labels[kind].slice(1)} deleted.`);
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const summaryCards = [
    {
      label: "Sales Revenue (Gross)",
      value: formatRwf(summary.totalRevenue),
      detail:
        summary.totalRefunds > 0
          ? `Before expenses, after ${formatRwf(summary.totalRefunds)} in recall refunds`
          : "Revenue before expenses",
      icon: ArrowUpRight,
      color: "bg-emerald-50 text-emerald-800",
    },
    {
      label: "Budgeted Spending",
      value: formatRwf(summary.budgetedExpenses),
      detail: "Charged against activity budgets",
      icon: ArrowDownRight,
      color: "bg-amber-50 text-amber-800",
    },
    {
      label: "Emergency Expenses",
      value: formatRwf(summary.emergencyExpenses),
      detail: "Tracked outside allocated budgets",
      icon: ReceiptText,
      color: "bg-rose-50 text-rose-800",
    },
    {
      label: "Unbudgeted Expenses",
      value: formatRwf(summary.unbudgetedExpenses),
      detail: "Older records without budget links",
      icon: ClipboardList,
      color: "bg-gray-100 text-gray-700",
    },
    {
      label: "Budget Remaining",
      value: formatRwf(summary.budgetRemaining),
      detail: "Total budget less budgeted spending",
      icon: Wallet,
      color: "bg-gray-100 text-gray-700",
    },
  ];

  const tabConfig: Array<{ id: FinanceTab; label: string; count: number }> = [
    { id: "budgets", label: "Budgets", count: visibleBudgets.length },
    { id: "expenses", label: "Expenses", count: visibleExpenses.length },
    { id: "revenues", label: "Revenue", count: visibleRevenues.length },
  ];

  const budgetSpent = (budgetId: number | string) =>
    expenses
      .filter(
        (expense) =>
          String(expense.budget_id) === String(budgetId) &&
          expense.expense_date.slice(0, 4) === selectedYear &&
          !isEmergencyExpense(expense.is_emergency),
      )
      .reduce((total, expense) => total + numberValue(expense.amount), 0);

  const budgetAllocationSections = viewedBudget
    ? [
        {
          label: "Labor",
          allocated: numberValue(viewedBudget.allocated_labor),
          spent: budgetCategorySpent(expenses, viewedBudget.id, "Labor"),
          details: [],
        },
        {
          label: "Inputs",
          allocated: numberValue(viewedBudget.allocated_inputs),
          spent: budgetCategorySpent(expenses, viewedBudget.id, "Inputs"),
          details: inputBudgetAllocations.map((allocation) => ({
            ...allocation,
            allocated: numberValue(viewedBudget[allocation.field]),
            spent: budgetCategorySpent(
              expenses,
              viewedBudget.id,
              allocation.category,
            ),
          })),
        },
        ...additionalBudgetAllocations.map((allocation) => ({
          label: allocation.category,
          allocated: numberValue(viewedBudget[allocation.field]),
          spent: budgetCategorySpent(
            expenses,
            viewedBudget.id,
            allocation.category,
          ),
          details: [],
        })),
        {
          label: "Equipment",
          allocated: numberValue(viewedBudget.allocated_equipment),
          spent: budgetCategorySpent(expenses, viewedBudget.id, "Equipment"),
          details: [],
        },
        {
          label: "Other / Utilities",
          allocated: numberValue(viewedBudget.allocated_other),
          spent: budgetCategorySpent(expenses, viewedBudget.id, "Other"),
          details: [],
        },
      ]
    : [];

  const farmOptions = farms.map((farm) => (
    <option key={farm.id} value={String(farm.id)}>
      {farm.farm_name}
    </option>
  ));

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#076935]">
            Farm management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Farm Finances
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Track budgets, operating costs, and farm income.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Financial year">
            <select
              value={selectedYear}
              onChange={(event) => setSelectedYear(event.target.value)}
              className={inputClass}
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Farm location">
            <select
              value={selectedFarmId}
              onChange={(event) => setSelectedFarmId(event.target.value)}
              className={inputClass}
            >
              <option value="all">All farms</option>
              {farmOptions}
            </select>
          </Field>
          <button
            type="button"
            onClick={() => {
              setSelectedYear(currentYear());
              setSelectedFarmId("all");
            }}
            className="self-end rounded-lg border border-[#076935]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#076935] transition hover:bg-emerald-50 sm:col-span-2"
          >
            Reset filters
          </button>
        </div>
      </header>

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
      {customerLoadError && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          Customer options are unavailable. Revenue can still be recorded
          without selecting a customer. {customerLoadError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-500">
                    {card.label}
                  </p>
                  <p className="mt-2 break-words text-2xl font-bold text-gray-900">
                    {card.value}
                  </p>
                  <p className="mt-2 text-xs text-gray-500">{card.detail}</p>
                </div>
                <span className={`rounded-xl p-3 ${card.color}`}>
                  <Icon size={22} />
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => openNewForm("budgets")}
          className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#055028]"
        >
          <CirclePlus size={17} />
          Create Budget
        </button>
        <button
          type="button"
          onClick={() => openNewForm("expenses")}
          className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-4 py-2.5 text-sm font-bold text-amber-800 transition hover:bg-amber-50"
        >
          <ReceiptText size={17} />
          Record Expense
        </button>
        <button
          type="button"
          onClick={() => openNewForm("revenues")}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-4 py-2.5 text-sm font-bold text-[#076935] transition hover:bg-emerald-50"
        >
          <Banknote size={17} />
          Record Revenue
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-3">
        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm 2xl:col-span-2">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Monthly Financial Trends
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Gross sales and spending by funding source in {selectedYear}.
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#076935]">
              {selectedYear}
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} margin={{ top: 8, right: 12, left: 8, bottom: 4 }}>
                <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(value: number) =>
                    new Intl.NumberFormat(undefined, {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(value)
                  }
                />
                <Tooltip
                  formatter={(value) => formatRwf(Number(value))}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: "#e5e7eb",
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#076935"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="budgetedExpenses"
                  name="Budgeted spending"
                  stroke="#f59e0b"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="emergencyExpenses"
                  name="Emergency spending"
                  stroke="#e11d48"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="unbudgetedExpenses"
                  name="Unbudgeted (legacy)"
                  stroke="#6b7280"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Expense Breakdown
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Spending by category in {selectedYear}.
            </p>
          </div>
          {expenseBreakdown.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-center text-sm text-gray-500">
              No expenses recorded for this selection.
            </div>
          ) : (
            <>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={94}
                      paddingAngle={3}
                    >
                      {expenseBreakdown.map((item) => (
                        <Cell
                          key={item.name}
                          fill={expenseColors[item.name] || "#94a3b8"}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatRwf(Number(value))} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {expenseBreakdown.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="flex items-center gap-2 text-gray-600">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: expenseColors[item.name] || "#94a3b8",
                        }}
                      />
                      {item.name}
                    </span>
                    <span className="font-semibold text-gray-900">
                      {formatRwf(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
          <div>
            <h2 className="font-bold text-gray-900">Financial Records</h2>
            <p className="mt-1 text-xs text-gray-500">
              Filtered to {selectedYear}
              {selectedFarmId !== "all"
                ? ` · ${farmById.get(selectedFarmId)?.farm_name || "selected farm"}`
                : " · All farms"}
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {tabConfig.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  activeTab === tab.id
                    ? "bg-[#076935] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {tab.label}
                <span className="ml-1.5 opacity-75">({tab.count})</span>
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-gray-500">
            <LoaderCircle size={20} className="animate-spin text-[#076935]" />
            Loading financial records…
          </div>
        ) : loadError ? (
          <div className="p-12 text-center text-sm text-red-700">
            Finance data is unavailable. Retry loading the records above.
          </div>
        ) : activeTab === "budgets" ? (
          visibleBudgets.length === 0 ? (
            <div className="p-12 text-center">
              <ClipboardList className="mx-auto text-gray-300" size={32} />
              <p className="mt-3 text-sm font-semibold text-gray-700">
                No budgets found
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Create a farm budget for {selectedYear} to start tracking
                allocations.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Farm</th>
                    <th className="px-4 py-3">Budget name</th>
                    <th className="px-4 py-3">Total budget</th>
                    <th className="px-4 py-3">Spent</th>
                    <th className="px-4 py-3">Remaining</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibleBudgets.map((budget) => {
                    const spent = budgetSpent(budget.id);
                    const total = numberValue(budget.total_budget);
                    const remaining = total - spent;
                    const usage = total > 0 ? (spent / total) * 100 : 0;
                    const overBudget = remaining < 0;
                    return (
                      <tr key={budget.id} className="hover:bg-gray-50/70">
                        <td className="px-4 py-4 font-semibold text-gray-900">
                          {farmById.get(String(budget.farm_id))?.farm_name ||
                            "Farm unavailable"}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-gray-900">
                            {budget.budget_name}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            Budget year {budget.budget_year}
                          </p>
                        </td>
                        <td className="px-4 py-4 font-medium text-gray-900">
                          {formatRwf(total)}
                        </td>
                        <td className="px-4 py-4 text-gray-800">
                          {formatRwf(spent)}
                        </td>
                        <td
                          className={`px-4 py-4 font-medium ${overBudget ? "text-red-700" : "text-emerald-700"}`}
                        >
                          {formatRwf(remaining)}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-100">
                              <div
                                className={`h-full rounded-full ${overBudget ? "bg-red-500" : "bg-[#076935]"}`}
                                style={{
                                  width: `${Math.min(usage, 100)}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs font-semibold text-gray-600">
                              {usage.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              overBudget
                                ? "bg-red-50 text-red-700"
                                : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {overBudget ? "Over Budget" : "Within Budget"}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => setViewedBudget(budget)}
                              aria-label={`View allocations for ${budget.budget_name}`}
                              className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-[#076935]"
                            >
                              <Eye size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openBudgetEdit(budget)}
                              aria-label="Edit budget"
                              className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-[#076935]"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteRecord("budgets", budget.id)}
                              aria-label="Delete budget"
                              className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === "expenses" ? (
          visibleExpenses.length === 0 ? (
            <div className="p-12 text-center">
              <ReceiptText className="mx-auto text-gray-300" size={32} />
              <p className="mt-3 text-sm font-semibold text-gray-700">
                No expenses found
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Expense records for this year and farm will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left text-sm">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Farm</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Labor person</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Supplier / receipt</th>
                    <th className="px-4 py-3">Budget</th>
                    <th className="px-4 py-3">Payment method</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibleExpenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-gray-50/70">
                      <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                        {formatDate(expense.expense_date)}
                      </td>
                      <td className="px-4 py-4 font-medium text-gray-900">
                        {farmById.get(String(expense.farm_id))?.farm_name ||
                          "Farm unavailable"}
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          {expense.category}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {expense.category === "Labor" ? (
                          <>
                            <p>{expense.labor_name || "Worker unavailable"}</p>
                            {expense.salary_reference != null && (
                              <p className="mt-1 text-xs text-gray-500">
                                Base salary ref.{" "}
                                {formatRwf(expense.salary_reference)} / month
                              </p>
                            )}
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-4 text-gray-700">
                        <p className="truncate">{expense.description}</p>
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        <p>{expense.supplier_name || "—"}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          {expense.receipt_number || ""}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {isEmergencyExpense(expense.is_emergency) ? (
                          <>
                            <p className="font-medium text-amber-800">
                              Emergency expense
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {expense.emergency_reason || "No reason recorded"}
                            </p>
                          </>
                        ) : expense.budget_id
                          ? budgetById.get(String(expense.budget_id))
                              ?.budget_name || "Budget unavailable"
                          : "No budget"}
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {expense.payment_method}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-gray-900">
                        {formatRwf(expense.amount)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openExpenseEdit(expense)}
                            aria-label="Edit expense"
                            className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-[#076935]"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteRecord("expenses", expense.id)}
                            aria-label="Delete expense"
                            className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : visibleRevenues.length === 0 ? (
          <div className="p-12 text-center">
            <Banknote className="mx-auto text-gray-300" size={32} />
            <p className="mt-3 text-sm font-semibold text-gray-700">
              No revenue records found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Sales for this year and farm will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
                <tr>
                  <th className="px-4 py-3">Sale date</th>
                  <th className="px-4 py-3">Farm</th>
                  <th className="px-4 py-3">Sale description</th>
                  <th className="px-4 py-3">Harvest / customer</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Unit price</th>
                  <th className="px-4 py-3">Payment method</th>
                  <th className="px-4 py-3">Total amount</th>
                  <th className="px-4 py-3">Delivery</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleRevenues.map((revenue) => {
                  const harvest = revenue.harvest_id
                    ? harvestById.get(String(revenue.harvest_id))
                    : null;
                  const unit = harvest?.harvest_unit || harvest?.yield_unit || "kg";
                  const plan = harvest
                    ? planById.get(String(harvest.crop_plan_id))
                    : null;
                  const customer = revenue.customer_id
                    ? customerById.get(String(revenue.customer_id))
                    : null;
                  const farmCustomer = revenue.farm_customer_id
                    ? farmCustomerById.get(String(revenue.farm_customer_id))
                    : null;
                  return (
                    <tr key={revenue.id} className="hover:bg-gray-50/70">
                      <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                        {formatDate(revenue.revenue_date)}
                      </td>
                      <td className="px-4 py-4 font-medium text-gray-900">
                        {farmById.get(String(revenue.farm_id))?.farm_name ||
                          "Farm unavailable"}
                      </td>
                      <td className="px-4 py-4 text-gray-800">
                        <p className="font-medium">{revenue.sale_description}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          Invoice {revenue.invoice_number || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        <p>{plan?.crop_name || "No linked harvest"}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          {customer
                            ? `${customer.first_name} ${customer.last_name}`
                            : farmCustomer?.full_name || "No customer"}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {numberValue(revenue.quantity_sold).toLocaleString()} {unit}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                        {formatRwf(revenue.unit_price)} / {unit}
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {revenue.payment_method}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-gray-900">
                        {formatRwf(netRevenue(revenue))}
                        {numberValue(revenue.recalled_quantity) > 0 && (
                          <p className="mt-1 text-xs font-normal text-red-700">
                            {numberValue(revenue.refund_amount) > 0 && (
                              <>
                                {formatRwf(revenue.total_amount)} less{" "}
                                {formatRwf(revenue.refund_amount)} recalled
                                <br />
                              </>
                            )}
                            {numberValue(
                              revenue.recalled_quantity,
                            ).toLocaleString()}{" "}
                            {unit} returned faulty
                            {numberValue(revenue.replaced_quantity) > 0 && (
                              <>
                                <br />
                                {numberValue(
                                  revenue.replaced_quantity,
                                ).toLocaleString()}{" "}
                                {unit} replaced
                              </>
                            )}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {customer || farmCustomer || revenue.delivery_date ? (
                          <button
                            type="button"
                            title="View delivery and delivery note"
                            onClick={() => setDeliveryRevenueId(revenue.id)}
                          >
                            <DeliveryStatusBadge sale={revenue} />
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openRevenueEdit(revenue)}
                            aria-label="Edit revenue"
                            className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-[#076935]"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteRecord("revenues", revenue.id)}
                            aria-label="Delete revenue"
                            className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={activeForm !== null}
        onClose={closeForm}
        title={
          activeForm === "budgets"
            ? `${editingId ? "Edit" : "Create"} Budget`
            : activeForm === "expenses"
              ? `${editingId ? "Edit" : "Record"} Expense`
              : `${editingId ? "Edit" : "Record"} Revenue`
        }
        size="xl"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={closeForm}
              disabled={isSaving}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="farm-finance-form"
              disabled={isSaving || farms.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving && <LoaderCircle size={16} className="animate-spin" />}
              {activeForm === "budgets"
                ? editingId
                  ? "Save Budget"
                  : "Create Budget"
                : activeForm === "expenses"
                  ? editingId
                    ? "Save Expense"
                    : "Record Expense"
                  : editingId
                    ? "Save Revenue"
                    : "Record Revenue"}
            </button>
          </div>
        }
      >
        {activeForm === "budgets" && (
          <form
            id="farm-finance-form"
            onSubmit={(event) => void saveBudget(event)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <Field label="Farm *">
              <select
                required
                value={budgetForm.farm_id}
                onChange={(event) =>
                  setBudgetForm((form) => ({
                    ...form,
                    farm_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select farm…</option>
                {farmOptions}
              </select>
            </Field>
            <Field label="Budget year *">
              <input
                type="number"
                min="2000"
                max="9999"
                required
                value={budgetForm.budget_year}
                onChange={(event) =>
                  setBudgetForm((form) => ({
                    ...form,
                    budget_year: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
            <Field label="Budget name *" className="sm:col-span-2">
              <input
                required
                value={budgetForm.budget_name}
                onChange={(event) =>
                  setBudgetForm((form) => ({
                    ...form,
                    budget_name: event.target.value,
                  }))
                }
                placeholder="e.g., 2026 Annual Operations Budget"
                className={inputClass}
              />
            </Field>
            <Field label="Total budget (RWF) *">
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={budgetForm.total_budget}
                onChange={(event) =>
                  setBudgetForm((form) => ({
                    ...form,
                    total_budget: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
            <div className="hidden sm:block" />
            <details className="rounded-xl border border-gray-200 p-4 sm:col-span-2">
              <summary className="cursor-pointer font-semibold text-gray-900">
                <span>Allocated for Inputs</span>
                <span className="ml-2 text-sm font-medium text-gray-500">
                  {formatRwf(budgetForm.allocated_inputs)}
                </span>
              </summary>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Allocated for Inputs total (RWF)">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={budgetForm.allocated_inputs}
                    onChange={(event) =>
                      setBudgetForm((form) => ({
                        ...form,
                        allocated_inputs: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </Field>
                {inputBudgetAllocations.map(({ field, label }) => (
                  <Field key={field} label={`${label} allocation (RWF)`}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={budgetForm[field]}
                      onChange={(event) =>
                        setBudgetForm((form) => ({
                          ...form,
                          [field]: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </Field>
                ))}
              </div>
            </details>
            {(
              [
                ["allocated_labor", "Allocated for Labor (RWF)"],
                ["allocated_equipment", "Allocated for Equipment (RWF)"],
                ["allocated_other", "Allocated for Other (RWF)"],
              ] as const
            ).map(([field, label]) => (
              <Field key={field} label={label}>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={budgetForm[field]}
                  onChange={(event) =>
                    setBudgetForm((form) => ({
                      ...form,
                      [field]: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>
            ))}
            {additionalBudgetAllocations.map(({ field, label }) => (
              <Field key={field} label={label}>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={budgetForm[field]}
                  onChange={(event) =>
                    setBudgetForm((form) => ({
                      ...form,
                      [field]: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>
            ))}
          </form>
        )}

        {activeForm === "expenses" && (
          <form
            id="farm-finance-form"
            onSubmit={(event) => void saveExpense(event)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <Field label="Farm *">
              <select
                required
                value={expenseForm.farm_id}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    farm_id: event.target.value,
                    budget_id: "",
                  }))
                }
                className={inputClass}
              >
                <option value="">Select farm…</option>
                {farmOptions}
              </select>
            </Field>
            <Field label="Expense date *">
              <input
                type="date"
                required
                value={expenseForm.expense_date}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    expense_date: event.target.value,
                    ...(event.target.value.slice(0, 4) !==
                    form.expense_date.slice(0, 4)
                      ? { budget_id: "" }
                      : {}),
                  }))
                }
                className={inputClass}
              />
            </Field>
            <Field label="Category *">
              <select
                required
                value={expenseForm.category}
                onChange={(event) => {
                  const category = event.target.value;
                  setExpenseForm((form) => ({
                    ...form,
                    category,
                    budget_id: "",
                    ...(category === "Labor"
                      ? {}
                      : {
                          employee_id: "",
                          labor_type: "employee" as const,
                          labor_name: "",
                          salary_reference: "",
                        }),
                  }));
                }}
                className={inputClass}
              >
                {expenseCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            {expenseForm.category === "Labor" && (
              <>
                <Field label="Labor source *">
                  <select
                    required
                    value={expenseForm.labor_type}
                    onChange={(event) => {
                      const laborType =
                        event.target.value === "employee" ? "employee" : "other";
                      setExpenseForm((form) => ({
                        ...form,
                        labor_type: laborType,
                        employee_id: "",
                        labor_name: "",
                        salary_reference: "",
                        amount:
                          laborType === "other" ? "" : form.amount,
                      }));
                    }}
                    className={inputClass}
                  >
                    <option value="employee">Registered employee</option>
                    <option value="other">Other labor / farm aid</option>
                  </select>
                </Field>
                {expenseForm.labor_type === "employee" ? (
                  <div>
                    <Field label="Employee *">
                      <select
                        required
                        value={expenseForm.employee_id}
                        disabled={isLoadingEmployees || Boolean(employeeLoadError)}
                        onChange={(event) => {
                          const employee = employeeById.get(event.target.value);
                          const salary = employee
                            ? numberValue(employee.salary_rwf)
                            : 0;
                          setExpenseForm((form) => ({
                            ...form,
                            employee_id: event.target.value,
                            labor_name: "",
                            salary_reference: employee ? String(salary) : "",
                            amount: employee ? String(salary) : "",
                            description:
                              employee && !form.description
                                ? `Labor cost - ${employee.fullname}`
                                : form.description,
                          }));
                        }}
                        className={inputClass}
                      >
                        <option value="">
                          {isLoadingEmployees
                            ? "Loading employees…"
                            : "Select employee…"}
                        </option>
                        {[...employees]
                          .sort((left, right) =>
                            left.fullname.localeCompare(right.fullname),
                          )
                          .map((employee) => (
                            <option
                              key={employee.id}
                              value={String(employee.id)}
                            >
                              {employee.fullname} ·{" "}
                              {formatRwf(employee.salary_rwf)} / month
                            </option>
                          ))}
                      </select>
                    </Field>
                    {employeeLoadError ? (
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-red-700">
                        <span role="alert">Could not load employees.</span>
                        <button
                          type="button"
                          onClick={() => void loadEmployees(true)}
                          className="font-semibold underline"
                        >
                          Retry
                        </button>
                      </div>
                    ) : selectedLaborEmployee ? (
                      <p className="mt-1 text-xs text-gray-500">
                        Monthly base salary:{" "}
                        {formatRwf(selectedLaborEmployee.salary_rwf)}. The
                        expense amount is prefilled and can be adjusted.
                      </p>
                    ) : employeesLoadAttempted && employees.length === 0 ? (
                      <p className="mt-1 text-xs text-gray-500">
                        No employee profiles found. Choose other labor to
                        continue.
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-gray-500">
                        Select an employee to load their monthly base salary.
                      </p>
                    )}
                  </div>
                ) : (
                  <Field label="Worker name or role *">
                    <input
                      required
                      value={expenseForm.labor_name}
                      onChange={(event) =>
                        setExpenseForm((form) => ({
                          ...form,
                          labor_name: event.target.value,
                        }))
                      }
                      placeholder="e.g., Farm aid / seasonal worker"
                      className={inputClass}
                    />
                  </Field>
                )}
              </>
            )}
            <Field label="Amount (RWF) *">
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={expenseForm.amount}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    amount: event.target.value,
                  }))
                }
                className={inputClass}
              />
              {expenseExceedsAllocation && (
                <div className="mt-1 space-y-1 text-xs font-medium text-red-700" role="alert">
                  {selectedBudgetRemaining !== null &&
                    numberValue(expenseForm.amount) > selectedBudgetRemaining && (
                      <p>
                        This is above the remaining {expenseForm.category} allocation
                        of {formatRwf(Math.max(selectedBudgetRemaining, 0))}.
                      </p>
                    )}
                  {selectedInputsRemaining !== null &&
                    numberValue(expenseForm.amount) > selectedInputsRemaining && (
                      <p>
                        This also exceeds the remaining overall Inputs allocation
                        of {formatRwf(Math.max(selectedInputsRemaining, 0))}.
                      </p>
                    )}
                  <p>Reduce the amount to continue; budget overruns are blocked.</p>
                </div>
              )}
            </Field>
            <Field label="Payment method *">
              <select
                required
                value={expenseForm.payment_method}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    payment_method: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Supplier">
              <input
                value={expenseForm.supplier_name}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    supplier_name: event.target.value,
                  }))
                }
                placeholder="Supplier name"
                className={inputClass}
              />
            </Field>
            <label className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              <input
                type="checkbox"
                checked={expenseForm.is_emergency}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    is_emergency: event.target.checked,
                    budget_id: "",
                    emergency_reason: event.target.checked
                      ? form.emergency_reason
                      : "",
                  }))
                }
                className="h-4 w-4 rounded border-amber-300 text-[#076935] focus:ring-[#076935]"
              />
              Emergency expense (not charged to an activity budget)
            </label>
            {expenseForm.is_emergency ? (
              <Field label="Emergency reason *">
                <input
                  required
                  value={expenseForm.emergency_reason}
                  onChange={(event) =>
                    setExpenseForm((form) => ({
                      ...form,
                      emergency_reason: event.target.value,
                    }))
                  }
                  placeholder="Explain why this expense was unplanned"
                  className={inputClass}
                />
              </Field>
            ) : (
              <Field label="Activity budget *">
                <select
                  required
                  value={expenseForm.budget_id}
                  onChange={(event) =>
                    setExpenseForm((form) => ({
                      ...form,
                      budget_id: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="">Select a budget…</option>
                  {budgetsForExpenseFarm.map(
                    ({ budget, allocated, spent }) => {
                      const remaining = allocated - spent;
                      const isSelected =
                        String(budget.id) === expenseForm.budget_id;
                      return (
                        <option
                          key={budget.id}
                          value={String(budget.id)}
                          disabled={remaining <= 0 && !isSelected}
                        >
                          {budget.budget_year} · {budget.budget_name} —{" "}
                          {formatRwf(Math.max(remaining, 0))} remaining of{" "}
                          {formatRwf(allocated)} ({expenseForm.category})
                        </option>
                      );
                    },
                  )}
                </select>
                <p className="mt-1 text-xs text-gray-500">
                  Spending is limited to the remaining {expenseForm.category}{" "}
                  allocation for the selected farm and year.
                </p>
              </Field>
            )}
            <Field label="Receipt number">
              <input
                value={expenseForm.receipt_number}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    receipt_number: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
            <Field label="Description *" className="sm:col-span-2">
              <textarea
                required
                rows={3}
                value={expenseForm.description}
                onChange={(event) =>
                  setExpenseForm((form) => ({
                    ...form,
                    description: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
          </form>
        )}

        {activeForm === "revenues" && (
          <form
            id="farm-finance-form"
            onSubmit={(event) => void saveRevenue(event)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <Field label="Farm *">
              <select
                required
                value={revenueForm.farm_id}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    farm_id: event.target.value,
                    harvest_id: "",
                    customer_reference: "",
                    new_customer_name: "",
                    new_customer_phone: "",
                    new_customer_email: "",
                  }))
                }
                className={inputClass}
              >
                <option value="">Select farm…</option>
                {farmOptions}
              </select>
            </Field>
            <Field label="Sale date *">
              <input
                type="date"
                required
                value={revenueForm.revenue_date}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    revenue_date: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
            <Field label="Related harvest">
              <select
                value={revenueForm.harvest_id}
                onChange={(event) => {
                  const harvestId = event.target.value;
                  const harvest = harvestById.get(harvestId);
                  const plan = harvest
                    ? planById.get(String(harvest.crop_plan_id))
                    : null;
                  setRevenueForm((form) => ({
                    ...form,
                    harvest_id: harvestId,
                    sale_description:
                      form.sale_description ||
                      (plan ? `${plan.crop_name} harvest sale` : ""),
                  }));
                }}
                className={inputClass}
              >
                <option value="">Select harvest record…</option>
                {filteredHarvests.map((harvest) => {
                  const plan = planById.get(String(harvest.crop_plan_id));
                  return (
                    <option key={harvest.id} value={String(harvest.id)}>
                      {plan?.crop_name || "Crop"} ·{" "}
                      {formatDate(harvest.harvest_date)}
                    </option>
                  );
                })}
              </select>
            </Field>
            <Field label="Customer">
              <select
                value={revenueForm.customer_reference}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    customer_reference: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">No customer selected</option>
                <optgroup label="Registered customers">
                  {customers.map((customer) => (
                    <option
                      key={customer.id}
                      value={`registered:${customer.id}`}
                    >
                      {customer.first_name} {customer.last_name}
                      {customer.email ? ` · ${customer.email}` : ""}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Farm customers">
                  {farmCustomers
                    .filter(
                      (customer) =>
                        revenueForm.farm_id &&
                        String(customer.farm_id) === revenueForm.farm_id,
                    )
                    .map((customer) => (
                      <option key={customer.id} value={`farm:${customer.id}`}>
                        {customer.full_name} · {customer.phone}
                      </option>
                    ))}
                </optgroup>
                <option value="new">+ Add a new customer</option>
              </select>
            </Field>
            {revenueForm.customer_reference === "new" && (
              <>
                <Field label="New customer name *">
                  <input
                    required
                    value={revenueForm.new_customer_name}
                    onChange={(event) =>
                      setRevenueForm((form) => ({
                        ...form,
                        new_customer_name: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="New customer phone *">
                  <input
                    required
                    type="tel"
                    value={revenueForm.new_customer_phone}
                    onChange={(event) =>
                      setRevenueForm((form) => ({
                        ...form,
                        new_customer_phone: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="New customer email (optional)">
                  <input
                    type="email"
                    value={revenueForm.new_customer_email}
                    onChange={(event) =>
                      setRevenueForm((form) => ({
                        ...form,
                        new_customer_email: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </Field>
                <BuyerCategoryFields
                  value={revenueForm}
                  onChange={(changes) =>
                    setRevenueForm((form) => ({ ...form, ...changes }))
                  }
                />
              </>
            )}
            <Field label="Sale description *" className="sm:col-span-2">
              <input
                required
                value={revenueForm.sale_description}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    sale_description: event.target.value,
                  }))
                }
                placeholder="e.g., Maize harvest sale"
                className={inputClass}
              />
            </Field>
            <Field label={`Quantity sold (${revenueUnit}) *`}>
              <input
                type="number"
                min="0.001"
                step="0.001"
                required
                value={revenueForm.quantity_sold}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    quantity_sold: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
            <Field label={`Unit price (RWF/${revenueUnit}) *`}>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={revenueForm.unit_price}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    unit_price: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
            <Field label="Total amount (RWF)">
              <input
                readOnly
                value={formatRwf(revenueTotal)}
                className={`${inputClass} bg-gray-50`}
              />
            </Field>
            <Field label="Payment method *">
              <select
                required
                value={revenueForm.payment_method}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    payment_method: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Invoice number">
              <input
                value={revenueForm.invoice_number}
                onChange={(event) =>
                  setRevenueForm((form) => ({
                    ...form,
                    invoice_number: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </Field>
            {(revenueForm.customer_reference !== "" || requiresDelivery) && (
              <DeliveryFields
                required={requiresDelivery}
                minDate={selectedRevenueHarvest?.harvest_date.slice(0, 10)}
                value={revenueForm}
                onChange={(changes) =>
                  setRevenueForm((form) => ({ ...form, ...changes }))
                }
              />
            )}
          </form>
        )}

        {farms.length === 0 && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            Create a farm before adding financial records.
          </p>
        )}
      </Modal>
      {deliveryRevenue && (
        <HarvestDeliveriesModal
          title={`Delivery · ${deliveryRevenue.sale_description}`}
          unit={
            deliveryHarvest?.harvest_unit || deliveryHarvest?.yield_unit || "kg"
          }
          sales={[
            {
              sale: deliveryRevenue,
              customerName:
                deliveryFarmCustomer?.full_name ||
                (deliveryCustomer
                  ? `${deliveryCustomer.first_name} ${deliveryCustomer.last_name}`
                  : "No customer"),
              buyerCategory: [
                deliveryFarmCustomer?.buyer_market,
                deliveryFarmCustomer?.buyer_type,
              ]
                .filter(Boolean)
                .join(" · "),
              email: (deliveryFarmCustomer || deliveryCustomer)?.email || "",
              phone: (deliveryFarmCustomer || deliveryCustomer)?.phone || "",
            },
          ]}
          onSaleUpdated={(updated) =>
            setRevenues((current) =>
              current.map((revenue) =>
                String(revenue.id) === String(updated.id)
                  ? { ...revenue, ...updated }
                  : revenue,
              ),
            )
          }
          onClose={() => setDeliveryRevenueId(null)}
        />
      )}
      <Modal
        open={viewedBudget !== null}
        onClose={() => setViewedBudget(null)}
        title={
          viewedBudget
            ? `Budget allocations · ${viewedBudget.budget_name}`
            : "Budget allocations"
        }
        size="lg"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setViewedBudget(null)}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        }
      >
        {viewedBudget && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-emerald-50 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                  Farm
                </p>
                <p className="mt-1 font-semibold text-gray-900">
                  {farmById.get(String(viewedBudget.farm_id))?.farm_name ||
                    "Farm unavailable"}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                  Budget year
                </p>
                <p className="mt-1 font-semibold text-gray-900">
                  {viewedBudget.budget_year}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                  Total budget
                </p>
                <p className="mt-1 font-semibold text-gray-900">
                  {formatRwf(viewedBudget.total_budget)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="font-bold text-gray-900">Allocation usage</h3>
              <p className="mt-1 text-sm text-gray-500">
                Review spending and remaining funds for each budget section.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {budgetAllocationSections.map((section) => {
                const remaining = section.allocated - section.spent;
                const usage =
                  section.allocated > 0
                    ? (section.spent / section.allocated) * 100
                    : 0;
                const overAllocation = remaining < 0;

                return (
                  <article
                    key={section.label}
                    className="rounded-xl border border-gray-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="font-semibold text-gray-900">
                        {section.label}
                      </h4>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          overAllocation
                            ? "bg-red-50 text-red-700"
                            : "bg-emerald-50 text-emerald-800"
                        }`}
                      >
                        {overAllocation ? "Over allocation" : "Within allocation"}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between gap-3 text-gray-600">
                        <span>Allocated</span>
                        <span className="font-medium text-gray-900">
                          {formatRwf(section.allocated)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3 text-gray-600">
                        <span>Spent</span>
                        <span className="font-medium text-gray-900">
                          {formatRwf(section.spent)}
                        </span>
                      </div>
                      <div
                        className={`flex justify-between gap-3 ${overAllocation ? "text-red-700" : "text-emerald-800"}`}
                      >
                        <span>{overAllocation ? "Over by" : "Remaining"}</span>
                        <span className="font-semibold">
                          {formatRwf(Math.abs(remaining))}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full ${
                          overAllocation ? "bg-red-500" : "bg-[#076935]"
                        }`}
                        style={{ width: `${Math.min(usage, 100)}%` }}
                      />
                    </div>
                    {section.label === "Inputs" && (
                      <details className="mt-4 border-t border-gray-100 pt-3">
                        <summary className="cursor-pointer text-sm font-semibold text-[#076935]">
                          Allocated for Inputs breakdown
                        </summary>
                        <div className="mt-3 space-y-2">
                          {section.details.map((detail) => (
                            <div
                              key={detail.field}
                              className="rounded-lg bg-gray-50 px-3 py-2 text-sm"
                            >
                              <div className="flex justify-between gap-3">
                                <span className="font-medium text-gray-700">
                                  {detail.label}
                                </span>
                                <span className="text-gray-900">
                                  {formatRwf(detail.allocated)}
                                </span>
                              </div>
                              <div className="mt-1 flex justify-between gap-3 text-xs text-gray-500">
                                <span>Spent</span>
                                <span>{formatRwf(detail.spent)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                    {section.label === "Other / Utilities" && (
                      <p className="mt-2 text-xs text-gray-500">
                        Utilities and Other expenses share this allocation.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            <div className="rounded-lg border border-gray-200 px-4 py-3 text-sm">
              <div className="flex justify-between gap-3 text-gray-600">
                <span>Total budget spent</span>
                <span className="font-semibold text-gray-900">
                  {formatRwf(budgetSpent(viewedBudget.id))}
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-3 text-gray-600">
                <span>Total budget remaining</span>
                <span className="font-semibold text-gray-900">
                  {formatRwf(
                    numberValue(viewedBudget.total_budget) -
                      budgetSpent(viewedBudget.id),
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
