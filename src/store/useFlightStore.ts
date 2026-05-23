import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface SearchQuery {
  origin: string;
  destination: string;
  date: string;
  passengers: number;
}

export interface PassengerDetails {
  fullName: string;
  passportNo: string;
  nationality: string;
  dob: string;
}

export interface Flight {
  id: string;
  flight_no: string;
  origin: string;
  destination: string;
  departs_at: string;
  arrives_at: string;
  aircraft_type: string;
  status: 'scheduled' | 'delayed' | 'departed' | 'arrived' | 'cancelled';
  base_price: number;
}

export interface Seat {
  id: string;
  flight_id: string;
  seat_number: string;
  class: 'economy' | 'business' | 'first';
  is_available: boolean;
  extra_fee: number;
}

interface FlightState {
  searchQuery: SearchQuery;
  selectedFlight: Flight | null;
  selectedSeat: Seat | null;
  bookingStep: number;
  passengerDetails: PassengerDetails | null;
  setSearchQuery: (query: Partial<SearchQuery>) => void;
  setSelectedFlight: (flight: Flight | null) => void;
  setSelectedSeat: (seat: Seat | null) => void;
  setBookingStep: (step: number) => void;
  setPassengerDetails: (details: PassengerDetails | null) => void;
  resetStore: () => void;
}

const initialSearchQuery: SearchQuery = {
  origin: "",
  destination: "",
  date: "",
  passengers: 1,
};

export const useFlightStore = create<FlightState>()(
  persist(
    (set) => ({
      searchQuery: initialSearchQuery,
      selectedFlight: null,
      selectedSeat: null,
      bookingStep: 1,
      passengerDetails: null,

      setSearchQuery: (query) =>
        set((state) => ({
          searchQuery: { ...state.searchQuery, ...query },
        })),

      setSelectedFlight: (flight) => set({ selectedFlight: flight }),
      setSelectedSeat: (seat) => set({ selectedSeat: seat }),
      setBookingStep: (step) => set({ bookingStep: step }),
      setPassengerDetails: (details) => set({ passengerDetails: details }),

      resetStore: () =>
        set({
          selectedFlight: null,
          selectedSeat: null,
          bookingStep: 1,
          passengerDetails: null,
        }),
    }),
    {
      name: "aeroquest-flight-storage",
      // Exclude sensitive passport number from localStorage
      partialize: (state) => {
        const { passengerDetails, ...rest } = state;
        const cleanPassenger = passengerDetails
          ? { ...passengerDetails, passportNo: "" }
          : null;
        return {
          ...rest,
          passengerDetails: cleanPassenger,
        };
      },
    }
  )
);
