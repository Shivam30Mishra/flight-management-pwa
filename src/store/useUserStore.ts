import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Booking {
  id: string;
  user_id: string;
  flight_id: string;
  seat_id: string;
  status: 'confirmed' | 'rescheduled' | 'cancelled';
  booked_at: string;
  total_price: number;
  pnr_code: string;
  flights: {
    flight_no: string;
    origin: string;
    destination: string;
    departs_at: string;
    arrives_at: string;
    aircraft_type: string;
    base_price: number;
  };
  seats: {
    seat_number: string;
    class: 'economy' | 'business' | 'first';
    extra_fee: number;
  };
  passengers?: {
    full_name: string;
    passport_no: string;
    nationality: string;
    dob: string;
  }[];
}

interface UserState {
  session: any | null;
  user: any | null;
  cachedBookings: Booking[];
  setSession: (session: any) => void;
  setUser: (user: any) => void;
  setCachedBookings: (bookings: Booking[]) => void;
  resetUserStore: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      session: null,
      user: null,
      cachedBookings: [],

      setSession: (session) =>
        set({
          session,
          user: session?.user || null,
        }),
      setUser: (user) => set({ user }),
      setCachedBookings: (bookings) => {
        set({ cachedBookings: bookings });
        if (typeof window !== "undefined") {
          localStorage.setItem("aeroquest-offline-bookings", JSON.stringify(bookings));
        }
      },
      resetUserStore: () => {
        set({ session: null, user: null, cachedBookings: [] });
        if (typeof window !== "undefined") {
          localStorage.removeItem("aeroquest-offline-bookings");
        }
      },
    }),
    {
      name: "aeroquest-user-storage",
      // Persist only the session token/data
      partialize: (state) => ({
        session: state.session,
      }),
    }
  )
);

// Helper to get bookings offline
export const getOfflineBookings = (): Booking[] => {
  if (typeof window === "undefined") return [];
  try {
    const data = localStorage.getItem("aeroquest-offline-bookings");
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error("Failed to parse offline bookings", e);
    return [];
  }
};
