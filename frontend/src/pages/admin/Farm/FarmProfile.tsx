import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Droplets,
  LocateFixed,
  LoaderCircle,
  MapPin,
  MapPinned,
  Pencil,
  Plus,
  RefreshCw,
  Sprout,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import { apiDelete, apiGet, apiPost, apiPut } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";
import WaterTreatmentFields from "./WaterTreatmentFields";
import { emptyWaterTreatment, type WaterTreatmentForm } from "./waterTreatment";
import WaterTreatmentsModal, {
  type WaterTreatmentRecord,
} from "./WaterTreatmentsModal";

type Section = "farms" | "crop-zones" | "water-sources";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
  farm_size?: number | string | null;
  farm_location?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  farm_manager_id?: number | string | null;
  field_boundaries?: string | null;
  status?: string | null;
}

interface CropZoneRecord {
  id: number | string;
  zone_name: string;
  zone_size?: number | string | null;
  farm_id: number | string;
  soil_type?: string | null;
  current_crop?: string | null;
  status?: string | null;
}

interface EmployeeRecord {
  id: number | string;
  fullname: string;
  emp_number?: string | null;
}

interface WaterResourceRecord {
  id: number | string;
  source_name: string;
  source_type?: string | null;
  farm_id: number | string;
  capacity?: number | string | null;
  location?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  water_quality?: string | null;
  status?: string | null;
}

interface FarmForm {
  farm_name: string;
  farm_size: string;
  farm_location: string;
  latitude: string;
  longitude: string;
  farm_manager_id: string;
  field_boundaries: string;
  status: string;
  zone_name: string;
  zone_size: string;
  farm_id: string;
  soil_type: string;
  current_crop: string;
  water_name: string;
  water_type: string;
  water_farm_id: string;
  water_capacity: string;
  water_location: string;
  water_latitude: string;
  water_longitude: string;
  water_quality: string;
}

const createEmptyForm = (): FarmForm => ({
  farm_name: "",
  farm_size: "",
  farm_location: "",
  latitude: "",
  longitude: "",
  farm_manager_id: "",
  field_boundaries: "",
  status: "active",
  zone_name: "",
  zone_size: "",
  farm_id: "",
  soil_type: "",
  current_crop: "",
  water_name: "",
  water_type: "Spring",
  water_farm_id: "",
  water_capacity: "",
  water_location: "",
  water_latitude: "",
  water_longitude: "",
  water_quality: "",
});

const inputClass =
  "mt-1 w-full rounded-md border border-gray-300 bg-white p-2.5 text-sm text-gray-900 outline-none focus:border-[#076935]";
const waterQualityOptions = ["Excellent", "Good", "Fair", "Poor", "Untested"];

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "The request failed.";
}

export default function FarmProfile() {
  usePageTitle("farm-profile", "Farm Profile");

  const [section, setSection] = useState<Section>("farms");
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [cropZones, setCropZones] = useState<CropZoneRecord[]>([]);
  const [waterResources, setWaterResources] = useState<WaterResourceRecord[]>([]);
  const [waterTreatments, setWaterTreatments] = useState<WaterTreatmentRecord[]>([]);
  const [newTreatment, setNewTreatment] = useState<WaterTreatmentForm | null>(null);
  const [treatmentSource, setTreatmentSource] = useState<WaterResourceRecord | null>(null);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [form, setForm] = useState<FarmForm>(createEmptyForm);

  const loadFarmData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const [
        farmResponse,
        cropZoneResponse,
        waterResourceResponse,
        employeeResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<CropZoneRecord[]>>("/api/crop-zones"),
        apiGet<ApiResponse<WaterResourceRecord[]>>("/api/water-resources"),
        apiGet<ApiResponse<EmployeeRecord[]>>("/api/employees"),
      ]);

      if (
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !cropZoneResponse.success ||
        !Array.isArray(cropZoneResponse.data) ||
        !waterResourceResponse.success ||
        !Array.isArray(waterResourceResponse.data) ||
        !employeeResponse.success ||
        !Array.isArray(employeeResponse.data)
      ) {
        throw new Error(
          "Farm, crop zone, water source, and employee records could not be loaded.",
        );
      }

      setFarms(farmResponse.data);
      setCropZones(cropZoneResponse.data);
      setWaterResources(waterResourceResponse.data);
      setEmployees(employeeResponse.data);
    } catch (error) {
      const message = getErrorMessage(error);
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadWaterTreatments = useCallback(async () => {
    try {
      const response = await apiGet<ApiResponse<WaterTreatmentRecord[]>>(
        "/api/water-treatments",
      );
      setWaterTreatments(response.data ?? []);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    void loadFarmData();
    void loadWaterTreatments();
  }, [loadFarmData, loadWaterTreatments]);

  const updateForm = (key: keyof FarmForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const openNewForm = () => {
    setEditingId(null);
    setForm(createEmptyForm());
    setIsModalOpen(true);

    if (section === "farms" || section === "water-sources") {
      fillCoordinatesFromLocation(
        section === "farms" ? "farm" : "water-source",
      );
    }
  };

  const deleteWaterResource = async (resource: WaterResourceRecord) => {
    if (!window.confirm(`Delete "${resource.source_name}"?`)) {
      return;
    }

    try {
      const response = await apiDelete<ApiResponse<unknown>>(
        `/api/water-resources/${resource.id}`,
      );

      if (!response.success) {
        throw new Error(
          response.message || "The water source could not be deleted.",
        );
      }

      setWaterResources((current) =>
        current.filter(
          (item) => String(item.id) !== String(resource.id),
        ),
      );
      toast.success("Water source deleted successfully.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const openFarmEdit = (farm: FarmRecord) => {
    setEditingId(farm.id);
    setForm({
      ...createEmptyForm(),
      farm_name: farm.farm_name || "",
      farm_size: farm.farm_size == null ? "" : String(farm.farm_size),
      farm_location: farm.farm_location || "",
      latitude: farm.latitude == null ? "" : String(farm.latitude),
      longitude: farm.longitude == null ? "" : String(farm.longitude),
      farm_manager_id:
        farm.farm_manager_id == null ? "" : String(farm.farm_manager_id),
      field_boundaries: farm.field_boundaries || "",
      status: farm.status || "active",
    });
    setIsModalOpen(true);
  };

  const openWaterResourceEdit = (resource: WaterResourceRecord) => {
    setEditingId(resource.id);
    setForm({
      ...createEmptyForm(),
      water_name: resource.source_name || "",
      water_type: resource.source_type || "Spring",
      water_farm_id: String(resource.farm_id),
      water_capacity:
        resource.capacity == null ? "" : String(resource.capacity),
      water_location: resource.location || "",
      water_latitude:
        resource.latitude == null ? "" : String(resource.latitude),
      water_longitude:
        resource.longitude == null ? "" : String(resource.longitude),
      water_quality: resource.water_quality || "",
      status: resource.status || "active",
    });
    setIsModalOpen(true);
  };

  const openCropZoneEdit = (zone: CropZoneRecord) => {
    setEditingId(zone.id);
    setForm({
      ...createEmptyForm(),
      zone_name: zone.zone_name || "",
      zone_size: zone.zone_size == null ? "" : String(zone.zone_size),
      farm_id: String(zone.farm_id),
      soil_type: zone.soil_type || "",
      current_crop: zone.current_crop || "",
      status: zone.status || "active",
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setForm(createEmptyForm());
    setNewTreatment(null);
  };

  const saveFarm = async () => {
    const payload = {
      farm_name: form.farm_name.trim(),
      farm_size: form.farm_size.trim(),
      farm_location: form.farm_location.trim(),
      latitude: form.latitude.trim() || null,
      longitude: form.longitude.trim() || null,
      farm_manager_id: form.farm_manager_id
        ? Number(form.farm_manager_id)
        : null,
      field_boundaries: form.field_boundaries.trim() || null,
      status: form.status,
    };

    try {
      setIsSaving(true);
      const response = editingId === null
        ? await apiPost<ApiResponse<FarmRecord>>("/api/farms", payload)
        : await apiPut<ApiResponse<FarmRecord>>(
            `/api/farms/${editingId}`,
            payload,
          );

      if (!response.success || !response.data) {
        throw new Error(response.message || "The farm could not be saved.");
      }

      if (editingId === null) {
        setFarms((current) => [...current, response.data!]);
        toast.success("Farm created successfully.");
      } else {
        setFarms((current) =>
          current.map((farm) =>
            String(farm.id) === String(editingId) ? response.data! : farm,
          ),
        );
        toast.success("Farm updated successfully.");
      }

      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const saveCropZone = async () => {
    const payload = {
      zone_name: form.zone_name.trim(),
      zone_size: form.zone_size.trim(),
      farm_id: Number(form.farm_id),
      soil_type: form.soil_type.trim(),
      current_crop: form.current_crop.trim(),
      status: form.status,
    };

    try {
      setIsSaving(true);
      const response = editingId === null
        ? await apiPost<ApiResponse<CropZoneRecord>>(
            "/api/crop-zones",
            payload,
          )
        : await apiPut<ApiResponse<CropZoneRecord>>(
            `/api/crop-zones/${editingId}`,
            payload,
          );

      if (!response.success || !response.data) {
        throw new Error(response.message || "The crop zone could not be saved.");
      }

      if (editingId === null) {
        setCropZones((current) => [...current, response.data!]);
        toast.success("Crop zone created successfully.");
      } else {
        setCropZones((current) =>
          current.map((zone) =>
            String(zone.id) === String(editingId) ? response.data! : zone,
          ),
        );
        toast.success("Crop zone updated successfully.");
      }

      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteFarm = async (farm: FarmRecord) => {
    if (!window.confirm(`Delete "${farm.farm_name}"?`)) {
      return;
    }

    try {
      const response = await apiDelete<ApiResponse<unknown>>(
        `/api/farms/${farm.id}`,
      );

      if (!response.success) {
        throw new Error(response.message || "The farm could not be deleted.");
      }

      setFarms((current) =>
        current.filter((item) => String(item.id) !== String(farm.id)),
      );
      toast.success("Farm deleted successfully.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const deleteCropZone = async (zone: CropZoneRecord) => {
    if (!window.confirm(`Delete "${zone.zone_name}"?`)) {
      return;
    }

    try {
      const response = await apiDelete<ApiResponse<unknown>>(
        `/api/crop-zones/${zone.id}`,
      );

      if (!response.success) {
        throw new Error(
          response.message || "The crop zone could not be deleted.",
        );
      }

      setCropZones((current) =>
        current.filter((item) => String(item.id) !== String(zone.id)),
      );
      toast.success("Crop zone deleted successfully.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const saveWaterResource = async () => {
    const payload = {
      source_name: form.water_name.trim(),
      source_type: form.water_type,
      farm_id: Number(form.water_farm_id),
      capacity: form.water_capacity.trim() || null,
      location: form.water_location.trim() || null,
      latitude: form.water_latitude.trim() || null,
      longitude: form.water_longitude.trim() || null,
      water_quality: form.water_quality.trim() || null,
      status: form.status,
    };

    try {
      setIsSaving(true);
      const response = editingId === null
        ? await apiPost<ApiResponse<WaterResourceRecord>>(
            "/api/water-resources",
            { ...payload, treatment: newTreatment },
          )
        : await apiPut<ApiResponse<WaterResourceRecord>>(
            `/api/water-resources/${editingId}`,
            payload,
          );

      if (!response.success || !response.data) {
        throw new Error(
          response.message || "The water source could not be saved.",
        );
      }

      if (editingId === null) {
        setWaterResources((current) => [...current, response.data!]);
        toast.success("Water source created successfully.");
        if (newTreatment) void loadWaterTreatments();
      } else {
        setWaterResources((current) =>
          current.map((resource) =>
            String(resource.id) === String(editingId)
              ? response.data!
              : resource,
          ),
        );
        toast.success("Water source updated successfully.");
      }

      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  function fillCoordinatesFromLocation(target: "farm" | "water-source") {
    if (!navigator.geolocation) {
      toast.error(
        "Location services are unavailable. You can enter coordinates manually.",
      );
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitudeKey = target === "farm" ? "latitude" : "water_latitude";
        const longitudeKey =
          target === "farm" ? "longitude" : "water_longitude";
        setForm((current) => ({
          ...current,
          [latitudeKey]:
            current[latitudeKey] || position.coords.latitude.toFixed(7),
          [longitudeKey]:
            current[longitudeKey] || position.coords.longitude.toFixed(7),
        }));
        setIsLocating(false);
        toast.success("Coordinates filled from your current location.");
      },
      (error) => {
        const messages: Record<number, string> = {
          1: "Location permission was denied. Allow access or enter coordinates manually.",
          2: "Your location is unavailable. Try again or enter coordinates manually.",
          3: "The location request timed out. Try again or enter coordinates manually.",
        };
        toast.error(
          messages[error.code] ||
            "Unable to get your location. Enter coordinates manually.",
        );
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (section === "farms") {
      await saveFarm();
    } else if (section === "crop-zones") {
      await saveCropZone();
    } else {
      await saveWaterResource();
    }
  };

  const sectionLabel =
    section === "farms"
      ? "Farm"
      : section === "crop-zones"
        ? "Crop zone"
        : "Water source";

  const renderInput = (
    key: keyof FarmForm,
    label: string,
    type = "text",
    required = false,
  ) => (
    <div>
      <label className="text-xs font-bold text-gray-700">
        {label}
        {required ? " *" : ""}
      </label>
      <input
        required={required}
        type={type}
        min={
          key === "latitude"
            || key === "water_latitude"
            ? "-90"
            : key === "longitude"
              || key === "water_longitude"
              ? "-180"
              : type === "number"
                ? "0"
                : undefined
        }
        max={
          key === "latitude"
            || key === "water_latitude"
            ? "90"
            : key === "longitude"
              || key === "water_longitude"
              ? "180"
              : undefined
        }
        step={type === "number" ? "any" : undefined}
        value={form[key]}
        onChange={(event) => updateForm(key, event.target.value)}
        className={inputClass}
      />
    </div>
  );

  const renderFarmSection = () => (
    <section className="rounded-2xl border border-[#076935]/10 bg-white p-5 shadow-xs">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900">Farms</h2>
          <p className="mt-1 text-xs text-gray-500">
            Farm records loaded from the farm API.
          </p>
        </div>
        <MapPinned className="text-[#076935]" size={21} />
      </div>

      {farms.length === 0 && !isLoading ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
          <MapPinned className="mx-auto text-gray-400" size={28} />
          <p className="mt-3 text-sm font-bold text-gray-800">No farms yet</p>
          <p className="mt-1 text-xs text-gray-500">
            Add a farm profile to get started.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {farms.map((farm) => (
            <article
              key={farm.id}
              className="rounded-xl border border-gray-100 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-gray-900">
                    {farm.farm_name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                    <MapPin size={13} />
                    {farm.farm_location || "Location not set"}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold capitalize text-emerald-700">
                  {farm.status || "active"}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                <p className="text-xs text-gray-500">
                  Size:{" "}
                  <span className="font-semibold text-gray-800">
                    {farm.farm_size || "Not set"}
                    {farm.farm_size ? " ha" : ""}
                  </span>
                </p>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openFarmEdit(farm)}
                    aria-label={`Edit ${farm.farm_name}`}
                    className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-[#076935]"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteFarm(farm)}
                    aria-label={`Delete ${farm.farm_name}`}
                    className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );

  const renderCropZoneSection = () => (
    <section className="rounded-2xl border border-[#076935]/10 bg-white p-5 shadow-xs">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900">Crop zones</h2>
          <p className="mt-1 text-xs text-gray-500">
            Growing areas linked to their farm.
          </p>
        </div>
        <Sprout className="text-[#076935]" size={21} />
      </div>

      {cropZones.length === 0 && !isLoading ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
          <Sprout className="mx-auto text-gray-400" size={28} />
          <p className="mt-3 text-sm font-bold text-gray-800">
            No crop zones yet
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Add a crop zone and assign it to a farm.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {cropZones.map((zone) => {
            const farm = farms.find(
              (item) => String(item.id) === String(zone.farm_id),
            );

            return (
              <article
                key={zone.id}
                className="rounded-xl border border-gray-100 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-gray-900">
                      {zone.zone_name}
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      {farm?.farm_name || `Farm #${zone.farm_id}`}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold capitalize text-emerald-700">
                    {zone.status || "active"}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                  <span>Crop: {zone.current_crop || "Not set"}</span>
                  <span>Soil: {zone.soil_type || "Not set"}</span>
                  <span>
                    Size: {zone.zone_size ? `${zone.zone_size} ha` : "Not set"}
                  </span>
                </div>
                <div className="mt-3 flex justify-end gap-1 border-t border-gray-100 pt-2">
                  <button
                    type="button"
                    onClick={() => openCropZoneEdit(zone)}
                    aria-label={`Edit ${zone.zone_name}`}
                    className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-[#076935]"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteCropZone(zone)}
                    aria-label={`Delete ${zone.zone_name}`}
                    className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  const treatmentsOf = (resource: WaterResourceRecord) =>
    waterTreatments.filter(
      (item) => String(item.water_resource_id) === String(resource.id),
    );

  const renderWaterTreatment = (resource: WaterResourceRecord) => {
    const latest = treatmentsOf(resource)[0];
    return (
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
        <p className="text-[11px] text-gray-600">
          {latest
            ? `Last treatment: ${latest.treatment_method}, ${latest.treatment_date}`
            : "No treatment recorded"}
          {latest?.next_treatment_date && (
            <span className="block">Next treatment: {latest.next_treatment_date}</span>
          )}
        </p>
        <button
          type="button"
          onClick={() => setTreatmentSource(resource)}
          className="shrink-0 rounded-lg border border-[#076935] px-3 py-1.5 text-xs font-bold text-[#076935] hover:bg-emerald-50"
        >
          Water treatment
        </button>
      </div>
    );
  };

  const renderWaterSourceSection = () => (
    <section className="rounded-2xl border border-[#076935]/10 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900">Water sources</h2>
          <p className="mt-1 text-xs text-gray-500">
            Water available for irrigation and farm operations.
          </p>
        </div>
        <Droplets className="text-sky-700" size={21} />
      </div>

      {waterResources.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
          <Droplets className="mx-auto text-gray-400" size={28} />
          <p className="mt-3 text-sm font-bold text-gray-800">
            No water sources recorded
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {waterResources.map((resource) => (
            <article key={resource.id} className="rounded-xl border border-gray-100 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    {resource.source_name}
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    {resource.source_type || "Type not set"} ·{" "}
                    {farms.find(
                      (farm) => String(farm.id) === String(resource.farm_id),
                    )?.farm_name || `Farm #${resource.farm_id}`}
                  </p>
                  <p className="mt-2 text-xs text-gray-600">
                    Capacity: {resource.capacity ?? "Not set"}
                    {resource.location ? ` · ${resource.location}` : ""}
                  </p>
                  {(resource.latitude || resource.longitude) && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      Coordinates: {resource.latitude || "—"},{" "}
                      {resource.longitude || "—"}
                    </p>
                  )}
                  {resource.water_quality && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      Quality: {resource.water_quality}
                    </p>
                  )}
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openWaterResourceEdit(resource)}
                    aria-label={`Edit ${resource.source_name}`}
                    className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-[#076935]"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteWaterResource(resource)}
                    aria-label={`Delete ${resource.source_name}`}
                    className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <p className="mt-2 text-[11px] capitalize text-gray-500">
                Status: {resource.status || "active"}
              </p>
              {renderWaterTreatment(resource)}
            </article>
          ))}
        </div>
      )}
    </section>
  );

  const modalTitle = editingId === null ? `Add ${sectionLabel}` : `Edit ${sectionLabel}`;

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
            Farm Profile
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage farms, crop zones, and water sources separately.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadFarmData()}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            {isLoading ? (
              <LoaderCircle className="animate-spin" size={15} />
            ) : (
              <RefreshCw size={15} />
            )}
            Refresh
          </button>
          <button
            type="button"
            onClick={openNewForm}
            disabled={
              (section === "crop-zones" || section === "water-sources") &&
              farms.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#076935] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#055028] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} /> Add {sectionLabel}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#076935]/10 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <MapPinned className="text-[#076935]" size={20} />
            <div>
              <p className="text-xs text-gray-500">Farms</p>
              <p className="text-xl font-bold text-gray-900">{farms.length}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-[#076935]/10 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Sprout className="text-emerald-700" size={20} />
            <div>
              <p className="text-xs text-gray-500">Crop zones</p>
              <p className="text-xl font-bold text-gray-900">
                {cropZones.length}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-[#076935]/10 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Droplets className="text-sky-700" size={20} />
            <div>
              <p className="text-xs text-gray-500">Water sources</p>
              <p className="text-xl font-bold text-gray-900">
                {waterResources.length}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Farm profile sections"
        className="flex flex-wrap gap-2 border-b border-gray-200"
      >
        {(
          [
            ["farms", "Farm", MapPinned],
            ["crop-zones", "Crop zones", Sprout],
            ["water-sources", "Water sources", Droplets],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={section === key}
            onClick={() => {
              closeModal();
              setSection(key);
            }}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-3 text-xs font-bold transition ${
              section === key
                ? "border-[#076935] text-[#076935]"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadFarmData()}
            className="font-bold underline"
          >
            Try again
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-gray-100 bg-white p-12 text-sm text-gray-500">
          <LoaderCircle className="animate-spin" size={18} />
          Loading farm records…
        </div>
      ) : (
        <>
          {section === "farms" && renderFarmSection()}
          {section === "crop-zones" && renderCropZoneSection()}
          {section === "water-sources" && renderWaterSourceSection()}
        </>
      )}

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        size="lg"
        title={modalTitle}
      >
        <form onSubmit={handleSubmit} className="space-y-5 text-xs">
          {section === "farms" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {renderInput("farm_name", "Farm name", "text", true)}
              {renderInput("farm_location", "Location")}
              {renderInput("farm_size", "Farm size (hectares)", "number")}
              <div>
                <label className="text-xs font-bold text-gray-700">
                  Farm manager
                </label>
                <select
                  value={form.farm_manager_id}
                  onChange={(event) =>
                    updateForm("farm_manager_id", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Unassigned</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.fullname}
                      {employee.emp_number ? ` (${employee.emp_number})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold text-gray-700">
                      Farm coordinates
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">
                      Use your device location or enter the coordinates manually.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fillCoordinatesFromLocation("farm")}
                    disabled={isLocating}
                    className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-[#076935]/20 px-3 py-2 text-xs font-bold text-[#076935] transition hover:bg-emerald-50 disabled:opacity-50 sm:self-auto"
                  >
                    {isLocating ? (
                      <LoaderCircle className="animate-spin" size={15} />
                    ) : (
                      <LocateFixed size={15} />
                    )}
                    {isLocating ? "Getting location…" : "Use my location"}
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {renderInput("latitude", "Latitude", "number")}
                  {renderInput("longitude", "Longitude", "number")}
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Status</label>
                <select
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-gray-700">
                  Field boundaries
                </label>
                <textarea
                  rows={3}
                  value={form.field_boundaries}
                  onChange={(event) =>
                    updateForm("field_boundaries", event.target.value)
                  }
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {section === "crop-zones" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {renderInput("zone_name", "Zone name", "text", true)}
              <div>
                <label className="text-xs font-bold text-gray-700">
                  Farm *
                </label>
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
              </div>
              {renderInput("zone_size", "Zone size (hectares)", "number")}
              {renderInput("current_crop", "Current crop")}
              <div>
                <label className="text-xs font-bold text-gray-700">Soil type</label>
                <select
                  value={form.soil_type}
                  onChange={(event) => updateForm("soil_type", event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select a soil type</option>
                  <option value="clay">Clay Soil</option>
                  <option value="sandy">Sandy Soil</option>
                  <option value="silt">Silt Soil</option>
                  {/* marsh soil */}
                  <option value="marsh">Marsh Soil</option>
                  <option value="peaty">Peaty Soil</option>
                  <option value="chalk">Chalk Soil</option>
                  <option value="loam">Loam Soil</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Status</label>
                <select
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          )}

          {section === "water-sources" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {renderInput("water_name", "Source name", "text", true)}
              <div>
                <label className="text-xs font-bold text-gray-700">Farm *</label>
                <select
                  required
                  value={form.water_farm_id}
                  onChange={(event) =>
                    updateForm("water_farm_id", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Select a farm</option>
                  {farms.map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.farm_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">
                  Source type
                </label>
                <select
                  value={form.water_type}
                  onChange={(event) =>
                    updateForm("water_type", event.target.value)
                  }
                  className={inputClass}
                >
                  <option>Spring</option>
                  <option>Reservoir</option>
                  <option>Well</option>
                  <option>Lake</option>
                  <option>Municipal</option>
                  <option>Borehole</option>
                  <option>River</option>
                  <option>Rainwater collection</option>
                  <option>Other</option>
                </select>
              </div>
              {renderInput("water_capacity", "Capacity", "number")}
              {renderInput("water_location", "Location")}
              <div className="sm:col-span-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold text-gray-700">
                      Water-source coordinates
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">
                      Use your device location or enter the coordinates manually.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fillCoordinatesFromLocation("water-source")}
                    disabled={isLocating}
                    className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-[#076935]/20 px-3 py-2 text-xs font-bold text-[#076935] transition hover:bg-emerald-50 disabled:opacity-50 sm:self-auto"
                  >
                    {isLocating ? (
                      <LoaderCircle className="animate-spin" size={15} />
                    ) : (
                      <LocateFixed size={15} />
                    )}
                    {isLocating ? "Getting location…" : "Use my location"}
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {renderInput("water_latitude", "Latitude", "number")}
                  {renderInput("water_longitude", "Longitude", "number")}
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">
                  Water quality
                </label>
                <select
                  value={form.water_quality}
                  onChange={(event) =>
                    updateForm("water_quality", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Select quality</option>
                  {form.water_quality &&
                    !waterQualityOptions.includes(form.water_quality) && (
                      <option value={form.water_quality}>
                        {form.water_quality}
                      </option>
                    )}
                  {waterQualityOptions.map((quality) => (
                    <option key={quality} value={quality}>
                      {quality}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Status</label>
                <select
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              {editingId === null && (
                <fieldset className="rounded-xl border border-gray-200 p-4 sm:col-span-2">
                  <legend className="px-1 text-xs font-bold text-gray-900">
                    Water treatment (optional)
                  </legend>
                  <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                    <input
                      type="checkbox"
                      checked={newTreatment !== null}
                      onChange={(event) =>
                        setNewTreatment(event.target.checked ? emptyWaterTreatment() : null)
                      }
                      className="size-4 accent-[#076935]"
                    />
                    This water has been treated
                  </label>
                  {newTreatment && (
                    <div className="mt-4">
                      <WaterTreatmentFields
                        value={newTreatment}
                        onChange={(changes) =>
                          setNewTreatment((current) => current && { ...current, ...changes })
                        }
                      />
                    </div>
                  )}
                </fieldset>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t pt-3">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-md border border-gray-300 px-4 py-2 font-semibold text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-md bg-[#076935] px-4 py-2 font-bold text-white hover:bg-[#055028] disabled:opacity-60"
            >
              {isSaving && <LoaderCircle className="animate-spin" size={14} />}
              {isSaving ? "Saving…" : editingId === null ? "Create" : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      {treatmentSource && (
        <WaterTreatmentsModal
          source={treatmentSource}
          treatments={treatmentsOf(treatmentSource)}
          onClose={() => setTreatmentSource(null)}
          onChanged={loadWaterTreatments}
        />
      )}
    </div>
  );
}
