import { create } from "zustand";

export interface CropZone {
  id: string;
  name: string;
  crop: string;
  areaHectares: number;
  status: "Growing" | "Preparing" | "Harvesting";
}

export interface WaterResource {
  id: string;
  name: string;
  type: string;
  capacity: string;
}

export interface FarmProfile {
  name: string;
  location: string;
  areaHectares: number;
}

interface FarmState {
  profile: FarmProfile;
  cropZones: CropZone[];
  waterResources: WaterResource[];
  updateProfile: (profile: FarmProfile) => void;
  addCropZone: (zone: Omit<CropZone, "id">) => void;
  addWaterResource: (resource: Omit<WaterResource, "id">) => void;
}

const INITIAL_PROFILE: FarmProfile = {
  name: "Kaina Fresh Demonstration Farm",
  location: "Rulindo District, Northern Province",
  areaHectares: 24,
};

const INITIAL_CROP_ZONES: CropZone[] = [
  {
    id: "zone-1",
    name: "North Field",
    crop: "Avocado",
    areaHectares: 10,
    status: "Growing",
  },
  {
    id: "zone-2",
    name: "River Plot",
    crop: "Tomatoes",
    areaHectares: 8,
    status: "Harvesting",
  },
  {
    id: "zone-3",
    name: "East Terrace",
    crop: "Chili peppers",
    areaHectares: 6,
    status: "Preparing",
  },
];

const INITIAL_WATER_RESOURCES: WaterResource[] = [
  {
    id: "water-1",
    name: "Nyabihu Spring",
    type: "Spring",
    capacity: "12,000 L/day",
  },
  {
    id: "water-2",
    name: "Upper Reservoir",
    type: "Reservoir",
    capacity: "85,000 L",
  },
];

export const useFarmStore = create<FarmState>((set) => ({
  profile: INITIAL_PROFILE,
  cropZones: INITIAL_CROP_ZONES,
  waterResources: INITIAL_WATER_RESOURCES,
  updateProfile: (profile) => set({ profile }),
  addCropZone: (zone) =>
    set((state) => ({
      cropZones: [...state.cropZones, { ...zone, id: `zone-${Date.now()}` }],
    })),
  addWaterResource: (resource) =>
    set((state) => ({
      waterResources: [
        ...state.waterResources,
        { ...resource, id: `water-${Date.now()}` },
      ],
    })),
}));
