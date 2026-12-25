import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, History, LoaderCircle, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { apiGet } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";
import HarvestDeliveriesModal from "./HarvestDeliveriesModal";
import type { HarvestSaleRecord } from "./HarvestDeliveriesModal";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
}

interface CropZoneRecord {
  id: number | string;
  farm_id: number | string;
  zone_name: string;
}

interface CropPlanRecord {
  id: number | string;
  crop_zone_id: number | string;
  crop_name: string;
  crop_variety?: string | null;
  harvest_date?: string | null;
}

interface FarmCustomerRecord {
  id: number | string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  buyer_market?: string | null;
  buyer_type?: string | null;
}

interface CustomerRecord {
  id: number | string;
  first_name: string;
  last_name: string;
  email?: string | null;
  phone?: string | null;
}

interface EmployeeRecord {
  id: number | string;
  fullname: string;
}

interface HarvestRecord {
  id: number | string;
  crop_plan_id: number | string;
  harvest_date: string;
  harvest_quantity?: number | string | null;
  yield_unit?: string | null;
  harvested_yield?: number | string | null;
  harvest_unit?: string | null;
  quality?: string | null;
  harvest_quality?: string | null;
  harvested_by?: number | string | null;
  status?: string | null;
  notes?: string | null;
  harvest_reason?: string | null;
}

type SortMode = "newest" | "oldest" | "farm";

function isSortMode(value: string): value is SortMode {
  return value === "newest" || value === "oldest" || value === "farm";
}

const selectClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935]";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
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

function harvestTiming(
  harvestDate: string,
  projectedDate?: string | null,
): string | null {
  if (!projectedDate) return null;
  const days = Math.round(
    (dateTimestamp(harvestDate) - dateTimestamp(projectedDate)) / 86_400_000,
  );
  if (days === 0) return "On projected date";
  const count = Math.abs(days);
  return `${count} ${count === 1 ? "day" : "days"} ${days < 0 ? "early" : "late"}`;
}

export default function HarvestHistory({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  usePageTitle(
    embedded ? "crop-planning" : "harvest-history",
    embedded ? "Crop Planning" : "Harvest History",
  );

  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [cropZones, setCropZones] = useState<CropZoneRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [sales, setSales] = useState<HarvestSaleRecord[]>([]);
  const [farmCustomers, setFarmCustomers] = useState<FarmCustomerRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [deliveriesHarvestId, setDeliveriesHarvestId] = useState<string | null>(
    null,
  );
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        harvestResponse,
        farmResponse,
        zoneResponse,
        planResponse,
        employeeResponse,
        saleResponse,
        farmCustomerResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<HarvestRecord[]>>("/api/harvests"),
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<CropZoneRecord[]>>("/api/crop-zones"),
        apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
        apiGet<ApiResponse<EmployeeRecord[]>>("/api/employees"),
        apiGet<ApiResponse<HarvestSaleRecord[]>>("/api/farm-revenues"),
        apiGet<ApiResponse<FarmCustomerRecord[]>>("/api/farm-customers"),
      ]);
      if (
        !harvestResponse.success ||
        !Array.isArray(harvestResponse.data) ||
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !zoneResponse.success ||
        !Array.isArray(zoneResponse.data) ||
        !planResponse.success ||
        !Array.isArray(planResponse.data) ||
        !employeeResponse.success ||
        !Array.isArray(employeeResponse.data) ||
        !saleResponse.success ||
        !Array.isArray(saleResponse.data) ||
        !farmCustomerResponse.success ||
        !Array.isArray(farmCustomerResponse.data)
      ) {
        throw new Error("Harvest history could not be loaded.");
      }

      setHarvests(harvestResponse.data);
      setFarms(farmResponse.data);
      setCropZones(zoneResponse.data);
      setCropPlans(planResponse.data);
      setEmployees(employeeResponse.data);
      setSales(saleResponse.data);
      setFarmCustomers(farmCustomerResponse.data);
    } catch (error) {
      const message = errorMessage(error);
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }

    // Registered customers only add names, so the history works without them.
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

  const records = useMemo(() => {
    const planById = new Map(cropPlans.map((plan) => [String(plan.id), plan]));
    const zoneById = new Map(cropZones.map((zone) => [String(zone.id), zone]));
    const farmById = new Map(farms.map((farm) => [String(farm.id), farm]));
    const employeeById = new Map(
      employees.map((employee) => [String(employee.id), employee]),
    );

    return harvests.map((harvest) => {
      const plan = planById.get(String(harvest.crop_plan_id));
      const zone = plan ? zoneById.get(String(plan.crop_zone_id)) : undefined;
      const farm = zone ? farmById.get(String(zone.farm_id)) : undefined;
      const employee = harvest.harvested_by
        ? employeeById.get(String(harvest.harvested_by))
        : undefined;
      return { harvest, plan, zone, farm, employee };
    });
  }, [cropPlans, cropZones, employees, farms, harvests]);

  const visibleRecords = useMemo(() => {
    const filtered = records.filter(
      ({ farm }) =>
        selectedFarmId === "all" || String(farm?.id ?? "") === selectedFarmId,
    );
    return filtered.sort((left, right) => {
      if (sortMode === "farm") {
        const leftFarm = left.farm?.farm_name || "";
        const rightFarm = right.farm?.farm_name || "";
        if (!leftFarm && rightFarm) return 1;
        if (leftFarm && !rightFarm) return -1;
        const farmOrder = leftFarm.localeCompare(rightFarm);
        if (farmOrder !== 0) return farmOrder;
      }
      const dateOrder =
        dateTimestamp(right.harvest.harvest_date) -
        dateTimestamp(left.harvest.harvest_date);
      return sortMode === "oldest" ? -dateOrder : dateOrder;
    });
  }, [records, selectedFarmId, sortMode]);

  const salesByHarvestId = useMemo(() => {
    const grouped = new Map<string, HarvestSaleRecord[]>();
    for (const sale of sales) {
      if (!sale.harvest_id || (!sale.farm_customer_id && !sale.customer_id)) {
        continue;
      }
      const key = String(sale.harvest_id);
      grouped.set(key, [...(grouped.get(key) || []), sale]);
    }
    return grouped;
  }, [sales]);
  const deliveriesRecord = records.find(
    ({ harvest }) => String(harvest.id) === deliveriesHarvestId,
  );
  const saleViews = (salesByHarvestId.get(deliveriesHarvestId || "") || []).map(
    (sale) => {
      const farmCustomer = farmCustomers.find(
        (item) => String(item.id) === String(sale.farm_customer_id),
      );
      const customer = customers.find(
        (item) => String(item.id) === String(sale.customer_id),
      );
      return {
        sale,
        customerName:
          farmCustomer?.full_name ||
          (customer
            ? `${customer.first_name} ${customer.last_name}`.trim()
            : "Registered customer"),
        buyerCategory: [farmCustomer?.buyer_market, farmCustomer?.buyer_type]
          .filter(Boolean)
          .join(" · "),
        email: (farmCustomer || customer)?.email || "",
        phone: (farmCustomer || customer)?.phone || "",
      };
    },
  );

  return (
    <div className={embedded ? "" : "space-y-6 pb-8"}>
      {!embedded && (
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#076935]">
              Farm management
            </p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900">
              Harvest History
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Browse harvest records across all farms and crop plans.
            </p>
          </div>
          <Link
            to="/admin/farm/crop-planning"
            className="inline-flex items-center gap-2 self-start rounded-lg border border-[#076935] px-3 py-2 text-sm font-semibold text-[#076935] hover:bg-emerald-50 sm:self-auto"
          >
            <CalendarDays size={16} />
            Crop planning
          </Link>
        </header>
      )}

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-emerald-50 p-2 text-[#076935]">
              <History size={19} />
            </span>
            <div>
              <h2 className="font-bold text-gray-900">All harvest records</h2>
              <p className="mt-1 text-xs text-gray-500">
                {isLoading ? "Loading…" : `${visibleRecords.length} records`}
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-48 text-xs font-semibold text-gray-600">
              Farm
              <select
                value={selectedFarmId}
                onChange={(event) => setSelectedFarmId(event.target.value)}
                className={selectClass}
              >
                <option value="all">All farms</option>
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>
                    {farm.farm_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-48 text-xs font-semibold text-gray-600">
              Sort by
              <select
                value={sortMode}
                onChange={(event) => {
                  if (isSortMode(event.target.value)) {
                    setSortMode(event.target.value);
                  }
                }}
                className={selectClass}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="farm">Farm A–Z</option>
              </select>
            </label>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <LoaderCircle className="animate-spin" size={18} />
            Loading harvest history…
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
        ) : visibleRecords.length === 0 ? (
          <div className="p-12 text-center">
            <History className="mx-auto text-gray-300" size={32} />
            <p className="mt-3 text-sm font-semibold text-gray-700">
              No harvest records found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {selectedFarmId === "all"
                ? "Harvest records will appear here when they are recorded."
                : "Try selecting another farm."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Harvest date</th>
                  <th className="px-4 py-3 font-semibold">Crop</th>
                  <th className="px-4 py-3 font-semibold">Farm &amp; zone</th>
                  <th className="px-4 py-3 font-semibold">Harvest quantity</th>
                  <th className="px-4 py-3 font-semibold">Yield</th>
                  <th className="px-4 py-3 font-semibold">Quality</th>
                  <th className="px-4 py-3 font-semibold">Harvested by</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Deliveries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleRecords.map(
                  ({ harvest, plan, zone, farm, employee }) => {
                    const timing = harvestTiming(
                      harvest.harvest_date,
                      plan?.harvest_date,
                    );
                    const harvestSales =
                      salesByHarvestId.get(String(harvest.id)) || [];
                    const delivered = harvestSales.filter(
                      (sale) => sale.delivery_note,
                    ).length;
                    return (
                      <tr key={harvest.id} className="hover:bg-gray-50/70">
                        <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                          {formatDate(harvest.harvest_date)}
                          {timing && (
                            <p className="mt-1 text-xs text-gray-500">
                              {timing}
                            </p>
                          )}
                          {harvest.harvest_reason && (
                            <p className="mt-1 max-w-52 whitespace-normal break-words text-xs text-gray-600">
                              Reason: {harvest.harvest_reason}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-semibold text-gray-900">
                            {plan?.crop_name || "Crop plan unavailable"}
                          </p>
                          {plan?.crop_variety && (
                            <p className="mt-1 text-xs text-gray-500">
                              {plan.crop_variety}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-gray-800">
                            {farm?.farm_name || "Farm unavailable"}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {zone?.zone_name || "Zone unavailable"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                          {harvest.harvest_quantity ?? "—"}{" "}
                          {harvest.yield_unit || ""}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                          {harvest.harvested_yield ?? "—"}{" "}
                          {harvest.harvest_unit || ""}
                        </td>
                        <td className="px-4 py-4 text-gray-700">
                          {harvest.quality || harvest.harvest_quality || "—"}
                        </td>
                        <td className="px-4 py-4 text-gray-700">
                          {employee?.fullname || "—"}
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold capitalize text-emerald-800 ring-1 ring-inset ring-emerald-200">
                            {harvest.status || "harvested"}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          {harvestSales.length === 0 ? (
                            <span className="text-gray-400">No sales</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setDeliveriesHarvestId(String(harvest.id))
                              }
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:border-emerald-300 hover:text-[#076935]"
                            >
                              <Truck size={14} />
                              {delivered} of {harvestSales.length} delivered
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  },
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {deliveriesRecord && (
        <HarvestDeliveriesModal
          title={`Deliveries · ${deliveriesRecord.plan?.crop_name || "Harvest"} · ${formatDate(deliveriesRecord.harvest.harvest_date)}`}
          unit={
            deliveriesRecord.harvest.harvest_unit ||
            deliveriesRecord.harvest.yield_unit ||
            ""
          }
          sales={saleViews}
          onSaleUpdated={(updated) =>
            setSales((current) =>
              current.map((sale) =>
                String(sale.id) === String(updated.id) ? updated : sale,
              ),
            )
          }
          onClose={() => setDeliveriesHarvestId(null)}
        />
      )}
    </div>
  );
}
