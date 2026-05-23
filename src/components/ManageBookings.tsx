"use client";

import { useState, useEffect } from "react";
import { 
  Calendar, Plane, AlertTriangle, CheckCircle2, User, 
  DollarSign, X, ChevronRight, Loader2, RefreshCw, Clipboard
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useUserStore, Booking, getOfflineBookings } from "@/store/useUserStore";
import { Flight, Seat } from "@/store/useFlightStore";
import SeatMap from "./SeatMap";

export default function ManageBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Cancellation state
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  // Rescheduling states
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [availableFlights, setAvailableFlights] = useState<Flight[]>([]);
  const [selectedNewFlight, setSelectedNewFlight] = useState<Flight | null>(null);
  const [selectedNewSeat, setSelectedNewSeat] = useState<Seat | null>(null);

  const { user, setCachedBookings } = useUserStore();
  const supabase = createClient();

  const fetchBookings = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    // If offline, retrieve cached list
    if (!navigator.onLine) {
      const offlineData = getOfflineBookings();
      setBookings(offlineData);
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchErr } = await supabase
        .from("bookings")
        .select(`
          id,
          user_id,
          flight_id,
          seat_id,
          status,
          booked_at,
          total_price,
          pnr_code,
          flights (
            flight_no,
            origin,
            destination,
            departs_at,
            arrives_at,
            aircraft_type,
            base_price
          ),
          seats (
            seat_number,
            class,
            extra_fee
          )
        `)
        .eq("user_id", user.id)
        .order("booked_at", { ascending: false });

      if (fetchErr) throw fetchErr;

      if (data) {
        // Map nested Supabase response to Booking interface
        const formatted: Booking[] = data.map((b: any) => ({
          id: b.id,
          user_id: b.user_id,
          flight_id: b.flight_id,
          seat_id: b.seat_id,
          status: b.status,
          booked_at: b.booked_at,
          total_price: b.total_price,
          pnr_code: b.pnr_code,
          flights: b.flights,
          seats: b.seats,
        }));
        setBookings(formatted);
        setCachedBookings(formatted); // Save to Zustand and localStorage
      }
    } catch (err: any) {
      setError(err.message || "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [user]);

  // Handle Cancellation
  const handleCancelConfirm = async () => {
    if (!cancelTarget || !user) return;
    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const { data, error: rpcError } = await supabase.rpc("cancel_booking", {
        p_booking_id: cancelTarget.id,
        p_user_id: user.id,
      });

      if (rpcError) throw rpcError;

      if (data?.success === false) {
        throw new Error(data.message || "Failed to cancel booking.");
      }

      setSuccess("Your booking has been successfully cancelled and the seat released.");
      setCancelTarget(null);
      await fetchBookings();
    } catch (err: any) {
      setError(err.message || "Could not process cancellation.");
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Rescheduling - Step 1: Open Reschedule modal and fetch flights on same route
  const startReschedule = async (booking: Booking) => {
    setRescheduleTarget(booking);
    setSelectedNewFlight(null);
    setSelectedNewSeat(null);
    setError(null);
    setSuccess(null);

    try {
      const { data, error: flightErr } = await supabase
        .from("flights")
        .select("*")
        .eq("origin", booking.flights.origin)
        .eq("destination", booking.flights.destination)
        .neq("id", booking.flight_id);

      if (flightErr) throw flightErr;
      setAvailableFlights(data || []);
    } catch (err: any) {
      setError("Failed to fetch alternative flights.");
    }
  };

  // Handle Rescheduling - Step 2: Confirm rescheduling
  const handleRescheduleConfirm = async () => {
    if (!rescheduleTarget || !selectedNewFlight || !selectedNewSeat || !user) return;
    setActionLoading(true);
    setError(null);
    setSuccess(null);

    // Calculate fee: charge price difference if new flight is more expensive
    const priceDiff = selectedNewFlight.base_price - rescheduleTarget.flights.base_price;
    const feeCharged = Math.max(0, priceDiff);

    try {
      const { data, error: rpcError } = await supabase.rpc("reschedule_booking", {
        p_booking_id: rescheduleTarget.id,
        p_user_id: user.id,
        p_new_flight_id: selectedNewFlight.id,
        p_new_seat_id: selectedNewSeat.id,
        p_fee_charged: feeCharged,
      });

      if (rpcError) throw rpcError;

      if (data?.success === false) {
        throw new Error(data.message || "Failed to reschedule booking.");
      }

      setSuccess(`Flight rescheduled successfully! Extra fee charged: $${feeCharged}.`);
      setRescheduleTarget(null);
      setSelectedNewFlight(null);
      setSelectedNewSeat(null);
      await fetchBookings();
    } catch (err: any) {
      setError(err.message || "Could not process rescheduling.");
    } finally {
      setActionLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto px-4">
        <div className="p-4 bg-slate-900/60 border border-white/5 rounded-full mb-4 text-blue-400">
          <Plane className="w-10 h-10 rotate-45" />
        </div>
        <h3 className="font-bold text-lg text-slate-200">No session detected</h3>
        <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">
          Please sign in to view, reschedule, or cancel your flight bookings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto px-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
            My Bookings
          </h2>
          <p className="text-slate-400 text-sm mt-0.5">Manage schedules, seat numbers, and receipts</p>
        </div>
        <button
          onClick={fetchBookings}
          className="p-2 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-xl transition flex items-center gap-1.5 text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Sync
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm font-medium flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-sm font-medium flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-400 text-sm">Syncing booking data...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="text-center py-16 glass-panel rounded-2xl p-8 border border-white/5">
          <Plane className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 text-sm font-semibold">You have no active flight bookings</p>
          <p className="text-slate-500 text-xs mt-1">Book your next journey from the Search page</p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const flight = booking.flights;
            const seat = booking.seats;
            const departsAt = new Date(flight.departs_at);

            return (
              <div key={booking.id} className="glass-panel border border-white/5 rounded-2xl p-5 hover:border-slate-800 transition">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4 mb-4">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-slate-500">
                      PNR CODE
                    </span>
                    <span className="px-2.5 py-1 bg-white/5 font-mono text-xs font-bold text-slate-200 border border-white/5 rounded-lg flex items-center gap-1.5">
                      <Clipboard className="w-3.5 h-3.5 text-blue-500" />
                      {booking.pnr_code}
                    </span>
                  </div>

                  <div>
                    {booking.status === "confirmed" && (
                      <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold rounded-full uppercase tracking-wider">
                        Confirmed
                      </span>
                    )}
                    {booking.status === "rescheduled" && (
                      <span className="px-2.5 py-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-semibold rounded-full uppercase tracking-wider">
                        Rescheduled
                      </span>
                    )}
                    {booking.status === "cancelled" && (
                      <span className="px-2.5 py-1 bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-semibold rounded-full uppercase tracking-wider">
                        Cancelled
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Flight Info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Plane className="w-4 h-4 text-blue-500" />
                      <span className="font-bold text-sm text-slate-200">
                        {flight.flight_no} ({flight.aircraft_type})
                      </span>
                    </div>
                    <div className="text-sm font-semibold flex items-center gap-2">
                      <span className="text-slate-100">{flight.origin}</span>
                      <ChevronRight className="w-3 h-3 text-slate-600" />
                      <span className="text-slate-100">{flight.destination}</span>
                    </div>
                    <p className="text-slate-400 text-xs">
                      Departure: {departsAt.toLocaleString()}
                    </p>
                  </div>

                  {/* Seat Info */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-500">
                      Seat Details
                    </span>
                    <p className="text-sm font-bold text-slate-200">
                      Seat {seat?.seat_number || "Unassigned"}
                    </p>
                    <p className="text-slate-400 text-xs capitalize">
                      {seat?.class || "Economy"} Class
                    </p>
                  </div>

                  {/* Financial Details / Actions */}
                  <div className="flex flex-col justify-between items-start md:items-end gap-4">
                    <div>
                      <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-500 block md:text-right">
                        Receipt
                      </span>
                      <p className="text-lg font-black text-emerald-400 flex items-center gap-0.5 md:justify-end">
                        <DollarSign className="w-4 h-4 shrink-0" />
                        {booking.total_price}
                      </p>
                    </div>

                    {booking.status !== "cancelled" && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => startReschedule(booking)}
                          className="px-3.5 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/20 rounded-lg text-xs font-semibold transition"
                        >
                          Reschedule
                        </button>
                        <button
                          onClick={() => setCancelTarget(booking)}
                          className="px-3.5 py-1.5 bg-red-600/10 hover:bg-red-600/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold transition"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md p-6 glass-panel rounded-2xl border-red-500/20">
            <h3 className="text-lg font-bold text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Cancel Booking?
            </h3>
            <p className="text-slate-300 text-sm mt-3 leading-relaxed">
              Are you sure you want to cancel booking <strong className="text-white">{cancelTarget.pnr_code}</strong>? 
              This action is permanent and will release your seat (<strong className="text-white">{cancelTarget.seats?.seat_number}</strong>) immediately.
            </p>

            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-400 mt-4 leading-relaxed">
              ⚠️ Note: Cancellations within 2 hours of departure will be rejected by the database flight control rules.
            </div>

            <div className="flex gap-3 mt-6 justify-end">
              <button
                disabled={actionLoading}
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-xs font-bold transition"
              >
                Back
              </button>
              <button
                disabled={actionLoading}
                onClick={handleCancelConfirm}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-red-500/10"
              >
                {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Interactive Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-xl p-6 glass-panel rounded-2xl my-8 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setRescheduleTarget(null)}
              className="absolute top-4 right-4 p-1 rounded-full text-slate-400 hover:text-slate-200 hover:bg-white/10 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-blue-400">
              Reschedule Booking: {rescheduleTarget.pnr_code}
            </h3>
            <p className="text-slate-400 text-xs mt-1">
              Route: {rescheduleTarget.flights.origin} to {rescheduleTarget.flights.destination}
            </p>

            {/* Step 1: Select Alternative Flight */}
            {!selectedNewFlight ? (
              <div className="mt-6 space-y-4">
                <h4 className="text-sm font-bold text-slate-200">Select Alternative Flight</h4>
                
                {availableFlights.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-6 text-center">
                    No other scheduled flights found on this route.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {availableFlights.map((flight) => {
                      const priceDiff = flight.base_price - rescheduleTarget.flights.base_price;
                      const rescheduleFee = Math.max(0, priceDiff);

                      return (
                        <div
                          key={flight.id}
                          className="p-4 bg-slate-900/40 border border-white/5 rounded-xl hover:border-slate-800 flex justify-between items-center gap-4 transition"
                        >
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-slate-200">
                              {flight.flight_no} ({flight.aircraft_type})
                            </p>
                            <p className="text-slate-400 text-xs">
                              Departs: {new Date(flight.departs_at).toLocaleString()}
                            </p>
                          </div>

                          <div className="text-right space-y-1">
                            <p className="text-sm font-black text-slate-300">${flight.base_price}</p>
                            <span className="text-[10px] block font-bold text-slate-500">
                              {rescheduleFee > 0 ? `+$${rescheduleFee} fare change` : "No extra fee"}
                            </span>
                            <button
                              onClick={() => setSelectedNewFlight(flight)}
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-xs transition"
                            >
                              Select
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Step 2: Select New Seat */
              <div className="mt-6 space-y-4">
                <div className="flex justify-between items-center bg-white/5 p-3 rounded-xl">
                  <div>
                    <h5 className="text-xs font-extrabold text-slate-400 uppercase">Selected Flight</h5>
                    <p className="text-sm font-bold text-white">{selectedNewFlight.flight_no}</p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedNewFlight(null);
                      setSelectedNewSeat(null);
                    }}
                    className="text-xs text-blue-400 hover:underline font-semibold"
                  >
                    Change Flight
                  </button>
                </div>

                <h4 className="text-sm font-bold text-slate-200 mt-6">Select Your New Seat</h4>
                <SeatMap
                  flightId={selectedNewFlight.id}
                  basePrice={selectedNewFlight.base_price}
                  onSeatSelect={(seat) => setSelectedNewSeat(seat)}
                  selectedSeatId={selectedNewSeat?.id || null}
                />

                {selectedNewSeat && (
                  <div className="p-4 bg-slate-900/60 border border-white/5 rounded-xl mt-6 space-y-3">
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Reschedule Penalty / Fare Diff:</span>
                      <span className="font-semibold text-slate-200">
                        ${Math.max(0, selectedNewFlight.base_price - rescheduleTarget.flights.base_price)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>New Seat Upgrade Fee ({selectedNewSeat.seat_number}):</span>
                      <span className="font-semibold text-slate-200">${selectedNewSeat.extra_fee}</span>
                    </div>
                    <div className="h-px bg-white/5"></div>
                    <div className="flex justify-between text-sm font-bold">
                      <span className="text-slate-300">Total Additional Cost:</span>
                      <span className="text-emerald-400">
                        $
                        {Math.max(0, selectedNewFlight.base_price - rescheduleTarget.flights.base_price) +
                          selectedNewSeat.extra_fee}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex gap-3 justify-end mt-6">
                  <button
                    onClick={() => {
                      setSelectedNewFlight(null);
                      setSelectedNewSeat(null);
                    }}
                    className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Back
                  </button>
                  <button
                    disabled={!selectedNewSeat || actionLoading}
                    onClick={handleRescheduleConfirm}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-lg shadow-emerald-500/10"
                  >
                    {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Confirm Reschedule
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
