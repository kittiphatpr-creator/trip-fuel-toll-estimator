import { create } from "zustand";
import { addTrip, loadHistory, saveHistory, type TripRecord } from "../lib/history";

interface HistoryState {
  trips: TripRecord[];
  add: (r: TripRecord) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useHistory = create<HistoryState>((set, get) => ({
  trips: loadHistory(),
  add: (r) => {
    const trips = addTrip(get().trips, r);
    saveHistory(trips);
    set({ trips });
  },
  remove: (id) => {
    const trips = get().trips.filter((t) => t.id !== id);
    saveHistory(trips);
    set({ trips });
  },
  clear: () => {
    saveHistory([]);
    set({ trips: [] });
  },
}));
