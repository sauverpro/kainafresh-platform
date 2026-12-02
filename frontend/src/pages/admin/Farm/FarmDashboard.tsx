import {
  ArrowUpRight,
  Droplets,
  MapPinned,
  Sprout,
  Tractor,
} from "lucide-react";
import { Link } from "react-router-dom";
import MetricCard from "../../../components/ui/MetricCard";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useFarmStore } from "../../../store/useFarmStore";

export default function FarmDashboard() {
  usePageTitle("farm-dashboard", "Farm Dashboard");

  const { profile, cropZones, waterResources } = useFarmStore();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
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
            A quick view of your land, crop zones, and water resources.
          </p>
        </div>
        <Link
          to="/admin/farm/profile"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#076935] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#055028]"
        >
          View Farm Profile <ArrowUpRight size={15} />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total Farm Area"
          value={profile.areaHectares}
          unit="hectares"
          subtext="Registered land"
          icon={<MapPinned size={21} />}
          badgeText="Farm land"
        />
        <MetricCard
          label="Crop Zones"
          value={cropZones.length}
          subtext="Across the farm"
          icon={<Sprout size={21} />}
          iconBg="bg-emerald-50 text-emerald-700"
          badgeText="Tracked"
        />
        <MetricCard
          label="Water Resources"
          value={waterResources.length}
          subtext="Available sources"
          icon={<Droplets size={21} />}
          iconBg="bg-sky-50 text-sky-700"
          badgeText="Tracked"
        />
        <MetricCard
          label="Equipment"
          value="6"
          subtext="Available for farm operations"
          icon={<Tractor size={21} />}
          iconBg="bg-amber-50 text-amber-700"
          badgeText="Mock data"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-[#076935]/10 bg-white p-5 shadow-xs xl:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">Crop zones</h2>
              <p className="mt-1 text-xs text-gray-500">
                Current production areas at {profile.name}.
              </p>
            </div>
            <Link
              to="/admin/farm/profile"
              className="text-xs font-bold text-[#076935] hover:underline"
            >
              Manage land
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {cropZones.map((zone) => (
              <div
                key={zone.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#076935]">
                    <Sprout size={19} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      {zone.name}
                    </p>
                    <p className="text-xs text-gray-500">{zone.crop}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-gray-600">
                    {zone.areaHectares} ha
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    {zone.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#076935]/10 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-gray-900">
            Water resources
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Sources available for irrigation.
          </p>
          <div className="mt-5 space-y-4">
            {waterResources.map((resource) => (
              <div key={resource.id} className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Droplets size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-gray-900">
                    {resource.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {resource.type} · {resource.capacity}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <Link
            to="/admin/farm/profile"
            className="mt-5 inline-flex text-xs font-bold text-[#076935] hover:underline"
          >
            View all farm details
          </Link>
        </section>
      </div>
    </div>
  );
}
