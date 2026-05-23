// Supabase Mock Client for Local Testing and Offline Capability
import { Flight, Seat } from "@/store/useFlightStore";
import { Booking } from "@/store/useUserStore";

// Pre-seeded flights matching seed.sql
const SEEDED_FLIGHTS: Flight[] = [
  { id: "11111111-1111-1111-1111-111111111111", flight_no: "AA100", origin: "JFK", destination: "LHR", departs_at: "2026-05-24T10:00:00Z", arrives_at: "2026-05-24T22:00:00Z", aircraft_type: "Boeing 777", status: "scheduled", base_price: 550.00 },
  { id: "22222222-2222-2222-2222-222222222222", flight_no: "AA101", origin: "LHR", destination: "JFK", departs_at: "2026-05-25T14:00:00Z", arrives_at: "2026-05-26T02:00:00Z", aircraft_type: "Boeing 777", status: "scheduled", base_price: 600.00 },
  { id: "33333333-3333-3333-3333-333333333333", flight_no: "JL771", origin: "NRT", destination: "SYD", departs_at: "2026-05-24T21:00:00Z", arrives_at: "2026-05-25T07:30:00Z", aircraft_type: "Boeing 787", status: "scheduled", base_price: 800.00 },
  { id: "44444444-4444-4444-4444-444444444444", flight_no: "JL772", origin: "SYD", destination: "NRT", departs_at: "2026-05-26T09:00:00Z", arrives_at: "2026-05-26T19:30:00Z", aircraft_type: "Boeing 787", status: "scheduled", base_price: 750.00 },
  { id: "55555555-5555-5555-5555-555555555555", flight_no: "EK073", origin: "DXB", destination: "CDG", departs_at: "2026-05-25T08:00:00Z", arrives_at: "2026-05-25T13:30:00Z", aircraft_type: "Airbus A380", status: "scheduled", base_price: 700.00 },
  { id: "66666666-6666-6666-6666-666666666666", flight_no: "EK074", origin: "CDG", destination: "DXB", departs_at: "2026-05-26T15:30:00Z", arrives_at: "2026-05-26T23:00:00Z", aircraft_type: "Airbus A380", status: "scheduled", base_price: 720.00 },
  { id: "77777777-7777-7777-7777-777777777777", flight_no: "HA001", origin: "LAX", destination: "HNL", departs_at: "2026-05-25T09:30:00Z", arrives_at: "2026-05-25T15:30:00Z", aircraft_type: "Airbus A330", status: "scheduled", base_price: 350.00 },
  { id: "88888888-8888-8888-8888-888888888888", flight_no: "HA002", origin: "HNL", destination: "LAX", departs_at: "2026-05-26T12:00:00Z", arrives_at: "2026-05-26T20:00:00Z", aircraft_type: "Airbus A330", status: "scheduled", base_price: 380.00 }
];

// Helper to initialize local storage mock DB
function initMockDB() {
  if (typeof window === "undefined") return;

  if (!localStorage.getItem("mock_flights")) {
    localStorage.setItem("mock_flights", JSON.stringify(SEEDED_FLIGHTS));
  }

  if (!localStorage.getItem("mock_seats")) {
    const seats: Seat[] = [];
    SEEDED_FLIGHTS.forEach((flight) => {
      // First Class (Rows 1-2, letters A, B, E, F)
      for (let r = 1; r <= 2; r++) {
        ["A", "B", "E", "F"].forEach((l) => {
          seats.push({
            id: `${flight.id}-seat-${r}${l}`,
            flight_id: flight.id,
            seat_number: `${r}${l}`,
            class: "first",
            is_available: true,
            extra_fee: 150,
          });
        });
      }
      // Business Class (Rows 3-6, letters A, B, E, F)
      for (let r = 3; r <= 6; r++) {
        ["A", "B", "E", "F"].forEach((l) => {
          seats.push({
            id: `${flight.id}-seat-${r}${l}`,
            flight_id: flight.id,
            seat_number: `${r}${l}`,
            class: "business",
            is_available: true,
            extra_fee: 50,
          });
        });
      }
      // Economy Class (Rows 7-14, letters A, B, C, D, E, F)
      for (let r = 7; r <= 14; r++) {
        ["A", "B", "C", "D", "E", "F"].forEach((l) => {
          seats.push({
            id: `${flight.id}-seat-${r}${l}`,
            flight_id: flight.id,
            seat_number: `${r}${l}`,
            class: "economy",
            is_available: true,
            extra_fee: 0,
          });
        });
      }
    });
    localStorage.setItem("mock_seats", JSON.stringify(seats));
  }

  if (!localStorage.getItem("mock_bookings")) {
    localStorage.setItem("mock_bookings", JSON.stringify([]));
  }

  if (!localStorage.getItem("mock_reschedules")) {
    localStorage.setItem("mock_reschedules", JSON.stringify([]));
  }
}

// Global emitter for simulating realtime subscriptions
class RealtimeEmitter extends EventTarget {
  emitSeatUpdate(seat: Seat) {
    this.dispatchEvent(new CustomEvent("seat_update", { detail: seat }));
  }
}
export const mockRealtimeEmitter = new RealtimeEmitter();

// Active interval to simulate other users booking/releasing seats
let simulatedBookingInterval: NodeJS.Timeout | null = null;
export function startSimulatedRealtime() {
  if (typeof window === "undefined" || simulatedBookingInterval) return;

  simulatedBookingInterval = setInterval(() => {
    const seatsData = localStorage.getItem("mock_seats");
    if (!seatsData) return;

    const seats: Seat[] = JSON.parse(seatsData);
    // Find an available seat to occupy, or occupied seat to free
    const randomIndex = Math.floor(Math.random() * seats.length);
    const seat = seats[randomIndex];
    
    // Don't modify seats that belong to user bookings
    const bookingsData = localStorage.getItem("mock_bookings") || "[]";
    const bookings: any[] = JSON.parse(bookingsData);
    const isUserSeat = bookings.some((b) => b.seat_id === seat.id && b.status !== "cancelled");
    
    if (isUserSeat) return;

    // Toggle availability
    seat.is_available = !seat.is_available;
    localStorage.setItem("mock_seats", JSON.stringify(seats));

    // Emit event
    mockRealtimeEmitter.emitSeatUpdate(seat);
  }, 12000); // Trigger every 12 seconds
}

export function createMockSupabaseClient() {
  if (typeof window !== "undefined") {
    initMockDB();
    startSimulatedRealtime();
  }

  const getSessionUser = () => {
    if (typeof window === "undefined") return null;
    const sessionStr = localStorage.getItem("mock_session");
    if (!sessionStr) return null;
    try {
      const session = JSON.parse(sessionStr);
      return session.user;
    } catch {
      return null;
    }
  };

  const getSession = () => {
    if (typeof window === "undefined") return null;
    const sessionStr = localStorage.getItem("mock_session");
    if (!sessionStr) return null;
    try {
      return JSON.parse(sessionStr);
    } catch {
      return null;
    }
  };

  return {
    auth: {
      getSession: async () => ({ data: { session: getSession() }, error: null }),
      getUser: async () => ({ data: { user: getSessionUser() }, error: null }),
      signInWithPassword: async ({ email }: { email: string }) => {
        const session = {
          access_token: "mock-jwt-token",
          user: {
            id: "user-uuid-1234-5678",
            email,
            user_metadata: {},
          },
        };
        localStorage.setItem("mock_session", JSON.stringify(session));
        window.dispatchEvent(new Event("mock_auth_change"));
        return { data: session, error: null };
      },
      signUp: async ({ email }: { email: string }) => {
        const session = {
          access_token: "mock-jwt-token",
          user: {
            id: "user-uuid-1234-5678",
            email,
            user_metadata: {},
          },
        };
        localStorage.setItem("mock_session", JSON.stringify(session));
        window.dispatchEvent(new Event("mock_auth_change"));
        return { data: session, error: null };
      },
      signOut: async () => {
        localStorage.removeItem("mock_session");
        window.dispatchEvent(new Event("mock_auth_change"));
        return { error: null };
      },
      onAuthStateChange: (callback: any) => {
        const handler = () => {
          const session = getSession();
          callback(session ? "SIGNED_IN" : "SIGNED_OUT", session);
        };
        if (typeof window !== "undefined") {
          window.addEventListener("mock_auth_change", handler);
          // Initial trigger
          setTimeout(handler, 0);
        }
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                if (typeof window !== "undefined") {
                  window.removeEventListener("mock_auth_change", handler);
                }
              },
            },
          },
        };
      },
    },

    from: (table: string) => {
      return {
        select: (columns = "*") => {
          return {
            eq: (col: string, val: any) => {
              return {
                single: async () => {
                  initMockDB();
                  const dataStr = localStorage.getItem(`mock_${table}`) || "[]";
                  const list = JSON.parse(dataStr);
                  const item = list.find((x: any) => x[col] === val);
                  return { data: item || null, error: item ? null : { message: "Not found" } };
                },
                then: async (resolve: any) => {
                  initMockDB();
                  const dataStr = localStorage.getItem(`mock_${table}`) || "[]";
                  let list = JSON.parse(dataStr);
                  
                  // Handle joins manually if needed
                  if (table === "bookings") {
                    const flights: Flight[] = JSON.parse(localStorage.getItem("mock_flights") || "[]");
                    const seats: Seat[] = JSON.parse(localStorage.getItem("mock_seats") || "[]");
                    list = list.map((b: any) => ({
                      ...b,
                      flights: flights.find((f) => f.id === b.flight_id),
                      seats: seats.find((s) => s.id === b.seat_id),
                    }));
                  }
                  
                  const filtered = list.filter((x: any) => x[col] === val);
                  return resolve({ data: filtered, error: null });
                },
              };
            },
            then: async (resolve: any) => {
              initMockDB();
              const dataStr = localStorage.getItem(`mock_${table}`) || "[]";
              let list = JSON.parse(dataStr);

              if (table === "bookings") {
                const flights = JSON.parse(localStorage.getItem("mock_flights") || "[]");
                const seats = JSON.parse(localStorage.getItem("mock_seats") || "[]");
                list = list.map((b: any) => ({
                  ...b,
                  flights: flights.find((f: any) => f.id === b.flight_id),
                  seats: seats.find((s: any) => s.id === b.seat_id),
                }));
              }
              return resolve({ data: list, error: null });
            },
            order: (col: string, { ascending = true } = {}) => {
              return {
                then: async (resolve: any) => {
                  initMockDB();
                  const dataStr = localStorage.getItem(`mock_${table}`) || "[]";
                  const list = JSON.parse(dataStr);
                  list.sort((a: any, b: any) => {
                    if (a[col] < b[col]) return ascending ? -1 : 1;
                    if (a[col] > b[col]) return ascending ? 1 : -1;
                    return 0;
                  });
                  return resolve({ data: list, error: null });
                },
              };
            },
          };
        },
      };
    },

    channel: (name: string) => {
      let registeredCallback: any = null;
      const handler = (e: any) => {
        if (registeredCallback) {
          const seat = e.detail;
          registeredCallback({
            new: seat,
            old: seat,
            eventType: "UPDATE",
          });
        }
      };

      const channelObj = {
        on: (type: string, filter: any, callback: any) => {
          registeredCallback = callback;
          if (typeof window !== "undefined") {
            mockRealtimeEmitter.addEventListener("seat_update", handler);
          }
          return channelObj;
        },
        subscribe: () => {
          return {
            unsubscribe: () => {
              if (typeof window !== "undefined") {
                mockRealtimeEmitter.removeEventListener("seat_update", handler);
              }
            },
          };
        },
      };

      return channelObj;
    },

    rpc: async (fn: string, params: any) => {
      initMockDB();
      const user = getSessionUser();
      if (!user && fn !== "reserve_seat") {
        return { data: { success: false, message: "Unauthorized" }, error: { message: "Unauthorized" } };
      }

      const flights: Flight[] = JSON.parse(localStorage.getItem("mock_flights") || "[]");
      const seats: Seat[] = JSON.parse(localStorage.getItem("mock_seats") || "[]");
      const bookings: any[] = JSON.parse(localStorage.getItem("mock_bookings") || "[]");
      const reschedules: any[] = JSON.parse(localStorage.getItem("mock_reschedules") || "[]");

      if (fn === "reserve_seat") {
        const seat = seats.find((s) => s.id === params.p_seat_id && s.flight_id === params.p_flight_id);
        if (!seat) {
          return { data: { success: false, message: "Seat not found" }, error: null };
        }
        if (!seat.is_available) {
          return { data: { success: false, message: "Seat is already occupied" }, error: null };
        }

        // Lock seat
        seat.is_available = false;
        localStorage.setItem("mock_seats", JSON.stringify(seats));

        const bookingId = crypto.randomUUID();
        const pnr = Math.random().toString(36).substring(2, 8).toUpperCase();
        const totalPrice = Number(params.p_base_price) + Number(params.p_extra_fee);

        const newBooking = {
          id: bookingId,
          user_id: params.p_user_id || "guest-user",
          flight_id: params.p_flight_id,
          seat_id: params.p_seat_id,
          status: "confirmed",
          booked_at: new Date().toISOString(),
          total_price: totalPrice,
          pnr_code: pnr,
        };

        bookings.push(newBooking);
        localStorage.setItem("mock_bookings", JSON.stringify(bookings));

        // Save passenger
        const passengers = JSON.parse(localStorage.getItem("mock_passengers") || "[]");
        passengers.push({
          id: crypto.randomUUID(),
          booking_id: bookingId,
          full_name: params.p_passenger_name,
          passport_no: params.p_passport_no,
          nationality: params.p_nationality,
          dob: params.p_dob,
        });
        localStorage.setItem("mock_passengers", JSON.stringify(passengers));

        // Trigger realtime event
        mockRealtimeEmitter.emitSeatUpdate(seat);

        return {
          data: {
            success: true,
            booking_id: bookingId,
            pnr_code: pnr,
            total_price: totalPrice,
          },
          error: null,
        };
      }

      if (fn === "cancel_booking") {
        const booking = bookings.find((b) => b.id === params.p_booking_id && b.user_id === params.p_user_id);
        if (!booking) {
          return { data: { success: false, message: "Booking not found" }, error: null };
        }

        const flight = flights.find((f) => f.id === booking.flight_id);
        if (!flight) {
          return { data: { success: false, message: "Flight not found" }, error: null };
        }

        // Enforce 2h cancellation rule
        const departsAt = new Date(flight.departs_at).getTime();
        const diffMs = departsAt - Date.now();
        const diffHours = diffMs / (1000 * 60 * 60);

        if (diffHours < 2) {
          return {
            data: { success: false, message: "Cancellations within 2 hours of departure are rejected." },
            error: { message: "Cancellations within 2 hours of departure are rejected." },
          };
        }

        booking.status = "cancelled";
        localStorage.setItem("mock_bookings", JSON.stringify(bookings));

        // Free the seat
        const seat = seats.find((s) => s.id === booking.seat_id);
        if (seat) {
          seat.is_available = true;
          localStorage.setItem("mock_seats", JSON.stringify(seats));
          mockRealtimeEmitter.emitSeatUpdate(seat);
        }

        return { data: { success: true, message: "Booking cancelled successfully" }, error: null };
      }

      if (fn === "reschedule_booking") {
        const booking = bookings.find((b) => b.id === params.p_booking_id && b.user_id === params.p_user_id);
        if (!booking) {
          return { data: { success: false, message: "Booking not found" }, error: null };
        }

        const newSeat = seats.find((s) => s.id === params.p_new_seat_id && s.flight_id === params.p_new_flight_id);
        if (!newSeat || !newSeat.is_available) {
          return { data: { success: false, message: "Selected seat is not available" }, error: null };
        }

        // Free old seat
        const oldSeat = seats.find((s) => s.id === booking.seat_id);
        if (oldSeat) {
          oldSeat.is_available = true;
        }

        // Lock new seat
        newSeat.is_available = false;
        localStorage.setItem("mock_seats", JSON.stringify(seats));

        // Insert reschedule
        reschedules.push({
          id: crypto.randomUUID(),
          booking_id: booking.id,
          old_flight_id: booking.flight_id,
          new_flight_id: params.p_new_flight_id,
          requested_at: new Date().toISOString(),
          fee_charged: params.p_fee_charged,
        });
        localStorage.setItem("mock_reschedules", JSON.stringify(reschedules));

        // Update booking
        booking.flight_id = params.p_new_flight_id;
        booking.seat_id = params.p_new_seat_id;
        booking.status = "rescheduled";
        booking.total_price = Number(booking.total_price) + Number(params.p_fee_charged);
        localStorage.setItem("mock_bookings", JSON.stringify(bookings));

        // Trigger updates
        if (oldSeat) mockRealtimeEmitter.emitSeatUpdate(oldSeat);
        mockRealtimeEmitter.emitSeatUpdate(newSeat);

        return { data: { success: true, message: "Rescheduled successfully" }, error: null };
      }

      return { data: null, error: { message: "Function not found" } };
    },
  };
}
