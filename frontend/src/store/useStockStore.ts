import { create } from "zustand";
import { apiGet, apiPost, apiPut, apiDelete } from "../api/client";

export interface Stock {
  id: number | string;
  productid: number;
  variety?: string | null;
  grade?: string | null;
  quantity: number;
  farm_plot?: string | null;
  harvest_date?: string | null;
  pack_date?: string | null;
  product_name?: string;
  product_image?: string | null;
  unit_id?: number;
  unit_code?: string;
  unit_name?: string;
  unit_symbol?: string;
  created_at?: string;
  updated_at?: string;
  harvest_recall_id?: number | string | null;
  recall_reason?: string | null;
  recall_action?: string | null;
}

export interface StockWriteOff {
  id: number | string;
  harvest_recall_id: number | string;
  harvest_id: number | string;
  harvest_date: string;
  crop_name?: string | null;
  variety?: string | null;
  farm_customer_id?: number | string | null;
  customer_id?: number | string | null;
  customer_name?: string | null;
  quantity: number | string;
  unit?: string | null;
  loss_value?: number | string | null;
  write_off_date: string;
  disposal_method: string;
  reason: string;
  recorded_by_name?: string | null;
}

export interface StockWriteOffInput {
  quantity: number;
  write_off_date: string;
  disposal_method: string;
  reason: string;
}

/** Stock returned by a harvest recall. It is never counted as sellable. */
export const isFaultyStock = (stock: Stock): boolean =>
  Boolean(stock.harvest_recall_id);

export interface StockInput {
  productid: number;
  variety?: string;
  grade?: string;
  quantity: number;
  farm_plot?: string;
  harvest_date?: string;
  pack_date?: string;
}

interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}

interface StockState {
  stocks: Stock[];
  writeOffs: StockWriteOff[];
  selected: Stock | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  fetchStocks: () => Promise<void>;
  getStock: (id: number | string) => Promise<void>;
  clearSelected: () => void;
  createStock: (input: StockInput) => Promise<boolean>;
  updateStock: (id: number | string, input: Partial<StockInput>) => Promise<boolean>;
  deleteStock: (id: number | string) => Promise<boolean>;
  fetchWriteOffs: () => Promise<void>;
  writeOffStock: (id: number | string, input: StockWriteOffInput) => Promise<boolean>;
  resetError: () => void;
}

const resolveImageUrl = (path?: string | null): string | null => {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const base = import.meta.env.VITE_API_BASE_URL || window.location.origin;
  return `${base}${path.startsWith("/") ? path : "/" + path}`;
};

const mapStock = (s: Stock): Stock => ({
  ...s,
  product_image: resolveImageUrl(s.product_image),
});

export const useStockStore = create<StockState>((set, get) => ({
  stocks: [],
  writeOffs: [],
  selected: null,
  loading: false,
  saving: false,
  error: null,

  fetchStocks: async () => {
    set({ loading: true, error: null });
    try {
      const res = await apiGet<ApiResponse<Stock[]>>("/api/stocks");
      const mapped = (res.data ?? []).map(mapStock);
      const uniqueMap = new Map<string | number, Stock>();
      mapped.forEach(item => {
        if (!uniqueMap.has(item.id)) {
          uniqueMap.set(item.id, item);
        }
      });
      set({ stocks: Array.from(uniqueMap.values()), loading: false });
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : "Failed to fetch stocks",
        loading: false,
      });
    }
  },

  getStock: async (id) => {
    set({ loading: true, error: null });
    try {
      const res = await apiGet<ApiResponse<Stock>>(`/api/stocks/${id}`);
      set({ selected: res.data ? mapStock(res.data) : null, loading: false });
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : "Failed to fetch stock",
        loading: false,
      });
    }
  },

  clearSelected: () => set({ selected: null }),

  createStock: async (input) => {
    set({ saving: true, error: null });
    try {
      await apiPost<ApiResponse<Stock>>("/api/stocks", input);
      await get().fetchStocks();
      set({ saving: false });
      return true;
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : "Failed to create stock",
        saving: false,
      });
      return false;
    }
  },

  updateStock: async (id, input) => {
    set({ saving: true, error: null });
    try {
      await apiPut<ApiResponse<Stock>>(`/api/stocks/${id}`, input);
      await get().fetchStocks();
      set({ saving: false });
      return true;
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : "Failed to update stock",
        saving: false,
      });
      return false;
    }
  },

  deleteStock: async (id) => {
    try {
      await apiDelete<ApiResponse>(`/api/stocks/${id}`);
      set({ stocks: get().stocks.filter((s) => s.id !== id) });
      return true;
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : "Failed to delete stock",
      });
      return false;
    }
  },

  fetchWriteOffs: async () => {
    try {
      const res = await apiGet<ApiResponse<StockWriteOff[]>>("/api/stock-write-offs");
      set({ writeOffs: res.data ?? [] });
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : "Failed to fetch write-offs",
      });
    }
  },

  writeOffStock: async (id, input) => {
    try {
      await apiPost<ApiResponse>(`/api/stocks/${id}/write-offs`, input);
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : "Failed to write off stock",
      });
      return false;
    }
    await Promise.all([get().fetchStocks(), get().fetchWriteOffs()]);
    return true;
  },

  resetError: () => set({ error: null }),
}));
