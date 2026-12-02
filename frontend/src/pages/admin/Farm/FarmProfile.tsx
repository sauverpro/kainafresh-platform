import { useState } from "react";
import type { FormEvent } from "react";
import {
  Droplets,
  MapPin,
  MapPinned,
  Plus,
  Sprout,
} from "lucide-react";
import Modal from "../../../components/ui/Modal";
import MetricCard from "../../../components/ui/MetricCard";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useFarmStore } from "../../../store/useFarmStore";

const inputClass =
  "mt-1 w-full rounded-md border border-gray-300 bg-white p-2.5 text-sm text-gray-900 outline-none focus:border-[#076935]";

const initialForm = {
  name: "",
  location: "",
  areaHectares: "",
  zoneName: "",
  crop: "",
  zoneArea: "",
  waterName: "",
  waterType: "Spring",
  waterCapacity: "",
};

export default function FarmProfile() {
  usePageTitle("farm-profile", "Farm Profile & Land");

  const {
    profile,
    cropZones,
    waterResources,
    updateProfile,
    addCropZone,
    addWaterResource,
  } = useFarmStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(initialForm);

  const openAddModal = () => {
    setForm({
      ...initialForm,
      name: profile.name,
      location: profile.location,
      areaHectares: String(profile.areaHectares),
    });
    setIsModalOpen(true);
  };

  const saveFarmDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateProfile({
      name: form.name.trim(),
      location: form.location.trim(),
      areaHectares: Number(form.areaHectares),
    });
    addCropZone({
      name: form.zoneName.trim(),
      crop: form.crop.trim(),
      areaHectares: Number(form.zoneArea),
      status: "Growing",
    });
    addWaterResource({
      name: form.waterName.trim(),
      type: form.waterType,
      capacity: form.waterCapacity.trim(),
    });
    setIsModalOpen(false);
    setForm(initialForm);
  };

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
            Farm Profile &amp; Land
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your farm size, crop zones, and water resources.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#076935] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#055028]"
        >
          <Plus size={16} /> Add Farm Details
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#076935]/10 bg-white shadow-xs">
        <div className="flex flex-col gap-4 bg-gradient-to-r from-[#076935] to-[#0b8042] p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              Farm profile
            </span>
            <h2 className="mt-3 text-xl font-bold">{profile.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-white/80">
              <MapPin size={15} /> {profile.location}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3">
            <MapPinned size={22} />
            <div>
              <p className="text-2xl font-extrabold">{profile.areaHectares}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/75">
                Total hectares
              </p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
          <MetricCard
            label="Crop Zones"
            value={cropZones.length}
            subtext="Defined growing areas"
            icon={<Sprout size={20} />}
            iconBg="bg-emerald-50 text-emerald-700"
          />
          <MetricCard
            label="Water Resources"
            value={waterResources.length}
            subtext="Registered water sources"
            icon={<Droplets size={20} />}
            iconBg="bg-sky-50 text-sky-700"
          />
          <MetricCard
            label="Farm Size"
            value={profile.areaHectares}
            unit="ha"
            subtext="Total registered land"
            icon={<MapPinned size={20} />}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#076935]/10 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900">Crop zones</h2>
              <p className="mt-1 text-xs text-gray-500">
                Land areas assigned to crops.
              </p>
            </div>
            <Sprout className="text-[#076935]" size={21} />
          </div>
          <div className="mt-4 divide-y divide-gray-100">
            {cropZones.map((zone) => (
              <div
                key={zone.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-gray-900">{zone.name}</p>
                  <p className="text-xs text-gray-500">{zone.crop}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-gray-800">
                    {zone.areaHectares} ha
                  </p>
                  <p className="text-[11px] text-gray-500">{zone.status}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#076935]/10 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Water resources
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Water sources available on the farm.
              </p>
            </div>
            <Droplets className="text-sky-700" size={21} />
          </div>
          <div className="mt-4 divide-y divide-gray-100">
            {waterResources.map((resource) => (
              <div
                key={resource.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    {resource.name}
                  </p>
                  <p className="text-xs text-gray-500">{resource.type}</p>
                </div>
                <p className="text-right text-xs font-semibold text-gray-600">
                  {resource.capacity}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        size="lg"
        title="Add Farm Details"
      >
        <form onSubmit={saveFarmDetails} className="space-y-5 text-xs">
          <section className="space-y-3">
            <h3 className="border-b border-gray-100 pb-2 text-sm font-bold text-[#076935]">
              Farm profile
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-gray-700">Farm Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. Green Valley Farm"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">Location *</label>
                <input
                  required
                  value={form.location}
                  onChange={(event) =>
                    setForm({ ...form, location: event.target.value })
                  }
                  className={inputClass}
                  placeholder="District, Province"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">
                  Total Farm Size (hectares) *
                </label>
                <input
                  required
                  min="0.01"
                  step="0.01"
                  type="number"
                  value={form.areaHectares}
                  onChange={(event) =>
                    setForm({ ...form, areaHectares: event.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. 24"
                />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="border-b border-gray-100 pb-2 text-sm font-bold text-[#076935]">
              Crop zone
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="font-bold text-gray-700">Zone Name *</label>
                <input
                  required
                  value={form.zoneName}
                  onChange={(event) =>
                    setForm({ ...form, zoneName: event.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. South Field"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">Crop *</label>
                <input
                  required
                  value={form.crop}
                  onChange={(event) =>
                    setForm({ ...form, crop: event.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. Maize"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">
                  Zone Size (hectares) *
                </label>
                <input
                  required
                  min="0.01"
                  step="0.01"
                  type="number"
                  value={form.zoneArea}
                  onChange={(event) =>
                    setForm({ ...form, zoneArea: event.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. 4"
                />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="border-b border-gray-100 pb-2 text-sm font-bold text-[#076935]">
              Water resource
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="font-bold text-gray-700">Name *</label>
                <input
                  required
                  value={form.waterName}
                  onChange={(event) =>
                    setForm({ ...form, waterName: event.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. Lower Reservoir"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">Resource Type</label>
                <select
                  value={form.waterType}
                  onChange={(event) =>
                    setForm({ ...form, waterType: event.target.value })
                  }
                  className={inputClass}
                >
                  <option>Spring</option>
                  <option>Reservoir</option>
                  <option>Well</option>
                  <option>River</option>
                  <option>Rainwater collection</option>
                  <option>Other</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-gray-700">
                  Capacity / Output *
                </label>
                <input
                  required
                  value={form.waterCapacity}
                  onChange={(event) =>
                    setForm({ ...form, waterCapacity: event.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. 5,000 L/day"
                />
              </div>
            </div>
          </section>

          <div className="flex justify-end gap-2 border-t pt-3">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="rounded-md border border-gray-300 px-4 py-2 font-semibold text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#076935] px-4 py-2 font-bold text-white hover:bg-[#055028]"
            >
              Save Farm Details
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
