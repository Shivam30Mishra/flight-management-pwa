"use client";

import { useState, useEffect } from "react";
import { 
  Plane, Search, ArrowRight, Calendar, Users, User, 
  Globe, Fingerprint, CheckCircle2, ArrowLeft, ShieldCheck, 
  DollarSign, Loader2, CalendarDays, RefreshCw 
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useFlightStore, Flight, Seat } from "@/store/useFlightStore";
import { useUserStore } from "@/store/useUserStore";
import SeatMap from "@/components/SeatMap";
import AuthModal from "@/components/AuthModal";

// Pre-seeded origins/destinations for easy dropdowns
const AIRPORTS = [
  { code: "JFK", name: "New York (JFK)" },
  { code: "LHR", name: "London (LHR)" },
  { code: "NRT", name: "Tokyo (NRT)" },
  { code: "SYD", name: "Sydney (SYD)" },
  { code: "DXB", name: "Dubai (DXB)" },
  { code: "CDG", name: "Paris (CDG)" },
  { code: "LAX", name: "Los Angeles (LAX)" },
  { code: "HNL", name: "Honolulu (HNL)" }
];

export default function Home() {
  const supabase = createClient();
  const { 
    searchQuery, selectedFlight, selectedSeat, bookingStep, passengerDetails,
    setSearchQuery, setSelectedFlight, setSelectedSeat, setBookingStep, setPassengerDetails, resetStore
  } = useFlightStore();
  const { user } = useUserStore();

  const [flights, setFlights] = useState<Flight[]>([]);
  const [loading, setLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [pnrCode, setPnrCode] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<any>(null);

  // Form states matching store for direct edit, syncing to store on step change
  const [origin, setOrigin] = useState(searchQuery.origin);
  const [destination, setDestination] = useState(searchQuery.destination);
  const [date, setDate] = useState(searchQuery.date);
  const [passengers, setPassengers] = useState(searchQuery.passengers);

  const [fullName, setFullName] = useState(passengerDetails?.fullName || "");
  const [passportNo, setPassportNo] = useState(passengerDetails?.passportNo || "");
  const [nationality, setNationality] = useState(passengerDetails?.nationality || "");
  const [dob, setDob] = useState(passengerDetails?.dob || "");

  // Update local inputs when store loads persisted state
  useEffect(() => {
    setOrigin(searchQuery.origin);
    setDestination(searchQuery.destination);
    setDate(searchQuery.date);
    setPassengers(searchQuery.passengers);
  }, [searchQuery]);

  useEffect(() => {
    if (passengerDetails) {
      setFullName(passengerDetails.fullName);
      setPassportNo(passengerDetails.passportNo);
      setNationality(passengerDetails.nationality);
      setDob(passengerDetails.dob);
    }
  }, [passengerDetails]);

  // Fetch flights on search query
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin || !destination) {
      setError("Please select both origin and destination.");
      return;
    }
    if (origin === destination) {
      setError("Origin and Destination cannot be the same.");
      return;
    }

    setLoading(true);
    setError(null);
    setFlights([]);

    try {
      // Save search query in store
      setSearchQuery({ origin, destination, date, passengers });

      const query = supabase
        .from("flights")
        .select("*")
        .eq("origin", origin)
        .eq("destination", destination);

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;

      if (data && data.length > 0) {
        setFlights(data);
      } else {
        setError("No flights found on this route. Please try another combination.");
      }
    } catch (err: any) {
      setError(err.message || "Failed to search flights.");
    } finally {
      setLoading(false);
    }
  };

  const selectFlight = (flight: Flight) => {
    setSelectedFlight(flight);
    setBookingStep(2); // Move to passenger details
  };

  const submitPassengerDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !passportNo || !nationality || !dob) {
      setError("All passenger fields are required.");
      return;
    }

    // Save in store (partialize automatically strips passportNo in localStorage)
    setPassengerDetails({ fullName, passportNo, nationality, dob });
    setError(null);
    setBookingStep(3); // Move to seat selection
  };

  // Perform atomic seat reservation via Supabase RPC
  const confirmBooking = async () => {
    if (!selectedFlight || !selectedSeat) return;
    
    // Auth Check
    if (!user) {
      setIsAuthOpen(true);
      return;
    }

    setBookingLoading(true);
    setError(null);

    try {
      const { data, error: rpcErr } = await supabase.rpc("reserve_seat", {
        p_flight_id: selectedFlight.id,
        p_seat_id: selectedSeat.id,
        p_user_id: user.id,
        p_passenger_name: fullName,
        p_passport_no: passportNo,
        p_nationality: nationality,
        p_dob: dob,
        p_base_price: selectedFlight.base_price,
        p_extra_fee: selectedSeat.extra_fee,
      });

      if (rpcErr) throw rpcErr;

      if (data && data.success) {
        setPnrCode(data.pnr_code);
        setConfirmedBooking({
          pnr: data.pnr_code,
          totalPrice: data.total_price,
          flight: selectedFlight,
          seat: selectedSeat,
          passengerName: fullName,
        });
        setBookingStep(4); // Move to confirmation boarding pass
      } else {
        throw new Error(data?.message || "Seat is already occupied. Please pick another seat.");
      }
    } catch (err: any) {
      setError(err.message || "Failed to book seat. Please try again.");
      setSelectedSeat(null); // Clear selected seat on failure
    } finally {
      setBookingLoading(false);
    }
  };

  // Reset booking state
  const handleBookAnother = () => {
    resetStore();
    setFlights([]);
    setFullName("");
    setPassportNo("");
    setNationality("");
    setDob("");
    setPnrCode(null);
    setConfirmedBooking(null);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Booking Steps Progress Indicator */}
      {bookingStep < 4 && (
        <div className="mb-10 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
          <span className={bookingStep >= 1 ? "text-blue-400 font-bold" : ""}>1. Search</span>
          <ArrowRight className="w-3.5 h-3.5" />
          <span className={bookingStep >= 2 ? "text-blue-400 font-bold" : ""}>2. Passenger</span>
          <ArrowRight className="w-3.5 h-3.5" />
          <span className={bookingStep >= 3 ? "text-blue-400 font-bold" : ""}>3. Seat Map</span>
          <ArrowRight className="w-3.5 h-3.5" />
          <span>4. Boarding Pass</span>
        </div>
      )}

      {error && bookingStep !== 3 && (
        <div className="p-4 mb-6 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {/* STEP 1: Flight Search & Results */}
      {bookingStep === 1 && (
        <div className="space-y-6">
          {/* Stunning Airline Hero Section */}
          <div className="relative h-60 md:h-64 w-full rounded-3xl overflow-hidden shadow-2xl border border-white/10">
            <img
              src="/hero_sunset.png"
              alt="AeroQuest Flight Portal"
              className="absolute inset-0 w-full h-full object-cover brightness-[0.75] select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090d16]/95 via-[#090d16]/20 to-transparent flex flex-col justify-end p-6">
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
                Discover the Skies with <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">AeroQuest</span>
              </h1>
              <p className="text-slate-300 text-xs md:text-sm font-medium mt-1 max-w-lg leading-relaxed">
                Book premium direct flights across the globe. Select your cabin seats, manage your schedule, and experience seamless travel.
              </p>
            </div>
          </div>

          <form onSubmit={handleSearch} className="glass-panel p-6 rounded-3xl space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Origin Dropdown */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1.5">
                  Origin Airport
                </label>
                <select
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="w-full py-2.5 px-3 glass-input rounded-xl text-sm text-slate-200"
                  required
                >
                  <option value="" className="bg-slate-950">Select Origin</option>
                  {AIRPORTS.map((a) => (
                    <option key={a.code} value={a.code} className="bg-slate-950">
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Destination Dropdown */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1.5">
                  Destination Airport
                </label>
                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full py-2.5 px-3 glass-input rounded-xl text-sm text-slate-200"
                  required
                >
                  <option value="" className="bg-slate-950">Select Destination</option>
                  {AIRPORTS.map((a) => (
                    <option key={a.code} value={a.code} className="bg-slate-950">
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Input */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1.5">
                  Departure Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full py-2 px-3 glass-input rounded-xl text-sm text-slate-200"
                  required
                  min="2026-05-24"
                />
              </div>

              {/* Passenger Count */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1.5">
                  Passengers
                </label>
                <input
                  type="number"
                  min="1"
                  max="9"
                  value={passengers}
                  onChange={(e) => setPassengers(Number(e.target.value))}
                  className="w-full py-2 px-3 glass-input rounded-xl text-sm text-slate-200"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-sm transition flex items-center justify-center gap-2 mt-4 shadow-lg shadow-blue-500/20 glow-btn"
            >
              <Search className="w-4 h-4" />
              <span>Search Flights</span>
            </button>
          </form>

          {/* Search Results */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-slate-400 text-sm">Searching for direct flights...</p>
            </div>
          ) : (
            flights.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-bold text-lg text-slate-300">Available Flights</h3>
                <div className="space-y-3">
                  {flights.map((flight) => {
                    const departsAt = new Date(flight.departs_at);
                    const arrivesAt = new Date(flight.arrives_at);
                    const durationHrs = Math.round((arrivesAt.getTime() - departsAt.getTime()) / (1000 * 60 * 60));

                    return (
                      <div
                        key={flight.id}
                        className="glass-panel border border-white/5 hover:border-slate-800 p-5 rounded-2xl flex flex-wrap justify-between items-center gap-4 transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center gap-2.5">
                            <span className="text-xs font-bold px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-md">
                              {flight.flight_no}
                            </span>
                            <span className="text-slate-400 text-xs">{flight.aircraft_type}</span>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-base font-extrabold text-white">{flight.origin}</span>
                            <ArrowRight className="w-4 h-4 text-slate-500" />
                            <span className="text-base font-extrabold text-white">{flight.destination}</span>
                          </div>

                          <p className="text-slate-400 text-xs flex items-center gap-1">
                            <CalendarDays className="w-3.5 h-3.5" />
                            {departsAt.toLocaleString()} ({durationHrs}h duration)
                          </p>
                        </div>

                        <div className="text-right space-y-2">
                          <div>
                            <span className="text-xs text-slate-500 font-bold block">Base Fare</span>
                            <span className="text-xl font-black text-emerald-400">${flight.base_price}</span>
                          </div>

                          <button
                            onClick={() => selectFlight(flight)}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition shadow-md shadow-blue-500/10"
                          >
                            Book Flight
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* STEP 2: Passenger Details Form */}
      {bookingStep === 2 && selectedFlight && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setBookingStep(1)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-200 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Flights</span>
            </button>

            <span className="text-xs text-slate-500">
              Selected: <strong className="text-slate-300">{selectedFlight.flight_no}</strong> ({selectedFlight.origin} → {selectedFlight.destination})
            </span>
          </div>

          <form onSubmit={submitPassengerDetails} className="glass-panel p-6 rounded-3xl space-y-4">
            <h3 className="font-bold text-lg bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent mb-2">
              Passenger Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1">
                  Full Name (as in passport)
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 glass-input rounded-xl text-sm text-slate-200"
                    placeholder="John Doe"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1">
                  Passport Number
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Fingerprint className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={passportNo}
                    onChange={(e) => setPassportNo(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 glass-input rounded-xl text-sm text-slate-200"
                    placeholder="A00000000"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1">
                  Nationality
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Globe className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 glass-input rounded-xl text-sm text-slate-200"
                    placeholder="American"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full py-2 px-3 glass-input rounded-xl text-sm text-slate-200"
                  max={new Date().toISOString().split("T")[0]}
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-sm transition flex items-center justify-center gap-1.5 mt-4 shadow-lg shadow-blue-500/20 glow-btn"
            >
              <span>Choose Cabin Seat</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* STEP 3: Interactive Seat Map */}
      {bookingStep === 3 && selectedFlight && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setBookingStep(2)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-200 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Passenger Details</span>
            </button>

            <span className="text-xs text-slate-500">
              Passenger: <strong className="text-slate-300">{fullName}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 glass-panel p-4 rounded-3xl">
              <SeatMap
                flightId={selectedFlight.id}
                basePrice={selectedFlight.base_price}
                onSeatSelect={(seat) => setSelectedSeat(seat)}
                selectedSeatId={selectedSeat?.id || null}
              />
            </div>

            {/* Price breakdown and confirmation panel */}
            <div className="glass-panel p-6 rounded-3xl space-y-5">
              <h3 className="font-bold text-base text-slate-200">Price Details</h3>
              
              <div className="space-y-2.5 text-xs text-slate-400">
                <div className="flex justify-between">
                  <span>Base Flight Ticket:</span>
                  <span className="font-semibold text-slate-200">${selectedFlight.base_price}</span>
                </div>
                {selectedSeat && (
                  <div className="flex justify-between">
                    <span>Seat {selectedSeat.seat_number} Upgrade ({selectedSeat.class}):</span>
                    <span className="font-semibold text-slate-200">${selectedSeat.extra_fee}</span>
                  </div>
                )}
                <div className="h-px bg-white/5 my-1"></div>
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-300">Total Price:</span>
                  <span className="text-emerald-400">
                    ${selectedFlight.base_price + (selectedSeat?.extra_fee || 0)}
                  </span>
                </div>
              </div>

              {error && (
                <div className="p-3 text-xs bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg">
                  {error}
                </div>
              )}

              {/* Booking Submission */}
              {user ? (
                <button
                  disabled={!selectedSeat || bookingLoading}
                  onClick={confirmBooking}
                  className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-sm transition flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/10 glow-btn"
                >
                  {bookingLoading ? (
                    <Loader2 className="w-4.5 h-4.5 animate-spin" />
                  ) : (
                    <>
                      <ShieldCheck className="w-4.5 h-4.5" />
                      <span>Confirm Reservation</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] text-amber-400 text-center leading-relaxed font-semibold">
                    ⚠️ Account login is required to confirm bookings.
                  </p>
                  <button
                    onClick={() => setIsAuthOpen(true)}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs transition"
                  >
                    Log In to Book
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Boarding Pass Confirmation */}
      {bookingStep === 4 && confirmedBooking && (
        <div className="space-y-8 flex flex-col items-center py-6">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 mx-auto mb-2">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-black text-white">Booking Confirmed!</h2>
            <p className="text-slate-400 text-sm">Your boarding pass has been generated successfully.</p>
          </div>

          {/* BOARDING PASS CARD */}
          <div className="w-full max-w-lg glass-panel rounded-3xl border border-white/10 shadow-2xl overflow-hidden relative">
            {/* Top Section */}
            <div className="bg-gradient-to-r from-blue-900/60 to-indigo-900/60 p-6 flex justify-between items-center">
              <div>
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-blue-300">
                  Boarding Pass
                </span>
                <h4 className="text-lg font-black text-white">{confirmedBooking.flight.flight_no}</h4>
              </div>
              <div className="text-right">
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-blue-300 block">
                  PNR Code
                </span>
                <span className="font-mono text-sm font-bold text-emerald-400 px-2 py-0.5 bg-white/5 border border-white/5 rounded">
                  {confirmedBooking.pnr}
                </span>
              </div>
            </div>

            {/* Middle Section (Route) */}
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between gap-6">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Depart
                  </span>
                  <span className="text-3xl font-black text-white">{confirmedBooking.flight.origin}</span>
                </div>
                <div className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-widest">
                    Direct
                  </span>
                  <div className="w-full h-px bg-white/5 relative">
                    <Plane className="w-3.5 h-3.5 text-blue-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90" />
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Arrive
                  </span>
                  <span className="text-3xl font-black text-white">{confirmedBooking.flight.destination}</span>
                </div>
              </div>

              {/* Passenger & Seat Info Grid */}
              <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-xs border-t border-white/5 pt-4">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                    Passenger
                  </span>
                  <span className="font-semibold text-slate-200 truncate block">
                    {confirmedBooking.passengerName}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                    Seat Number
                  </span>
                  <span className="font-bold text-blue-400 text-sm">
                    {confirmedBooking.seat.seat_number} ({confirmedBooking.seat.class.toUpperCase()})
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                    Departure Time
                  </span>
                  <span className="font-semibold text-slate-200">
                    {new Date(confirmedBooking.flight.departs_at).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                    Aircraft
                  </span>
                  <span className="font-semibold text-slate-200">
                    {confirmedBooking.flight.aircraft_type}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom barcode decoration */}
            <div className="border-t-2 border-dashed border-white/10 bg-slate-950/40 p-5 flex justify-between items-center">
              <div>
                <span className="text-[9px] text-slate-500 font-bold uppercase block">Price Paid</span>
                <span className="text-base font-extrabold text-emerald-400 flex items-center">
                  <DollarSign className="w-3.5 h-3.5 shrink-0" />
                  {confirmedBooking.totalPrice}
                </span>
              </div>
              <div className="h-8 w-44 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.06),rgba(255,255,255,0.06)_1px,transparent_1px,transparent_4px)]"></div>
            </div>
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => {
                window.location.href = "/bookings";
              }}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition"
            >
              View My Bookings
            </button>
            <button
              onClick={handleBookAnother}
              className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-xl text-sm font-semibold transition border border-white/5"
            >
              Book Another Flight
            </button>
          </div>
        </div>
      )}

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
}
