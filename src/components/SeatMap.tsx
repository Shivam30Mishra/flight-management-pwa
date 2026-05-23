"use client";

import { useState, useEffect } from "react";
import { Info, HelpCircle } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Seat } from "@/store/useFlightStore";

interface SeatMapProps {
  flightId: string;
  basePrice: number;
  onSeatSelect: (seat: Seat) => void;
  selectedSeatId: string | null;
}

export default function SeatMap({ flightId, basePrice, onSeatSelect, selectedSeatId }: SeatMapProps) {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredSeat, setHoveredSeat] = useState<Seat | null>(null);
  const supabase = createClient();

  useEffect(() => {
    let active = true;

    async function fetchSeats() {
      setLoading(true);
      const { data, error } = await supabase
        .from("seats")
        .select("*")
        .eq("flight_id", flightId);

      if (error) {
        console.error("Error fetching seats:", error);
      } else if (active && data) {
        // Sort seats alphanumerically by seat_number
        const sorted = [...data].sort((a: Seat, b: Seat) => {
          const numA = parseInt(a.seat_number);
          const numB = parseInt(b.seat_number);
          if (numA !== numB) return numA - numB;
          const letterA = a.seat_number.replace(numA.toString(), "");
          const letterB = b.seat_number.replace(numB.toString(), "");
          return letterA.localeCompare(letterB);
        });
        setSeats(sorted);
      }
      if (active) setLoading(false);
    }

    fetchSeats();

    // Subscribe to Supabase Realtime for seat updates on this flight
    const channel = supabase
      .channel(`seats_flight_${flightId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "seats",
          filter: `flight_id=eq.${flightId}`,
        },
        (payload: any) => {
          if (active) {
            setSeats((prev) =>
              prev.map((s) => (s.id === payload.new.id ? (payload.new as Seat) : s))
            );
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      channel.unsubscribe();
    };
  }, [flightId, supabase]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm animate-pulse">Loading cabin layout...</p>
      </div>
    );
  }

  // Row mappings:
  // First Class: rows 1-2
  // Business Class: rows 3-6
  // Economy Class: rows 7-14
  const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const columns = ["A", "B", "C", "AISLE", "D", "E", "F"];

  const getSeat = (row: number, col: string) => {
    return seats.find((s) => s.seat_number === `${row}${col}`);
  };

  const getSeatColor = (seat: Seat) => {
    if (seat.id === selectedSeatId) return "bg-blue-600 border-blue-400 text-white animate-pulse-select shadow-lg shadow-blue-500/30";
    if (!seat.is_available) return "bg-slate-800/40 border-slate-900 text-slate-600 cursor-not-allowed";
    
    switch (seat.class) {
      case "first":
        return "bg-amber-500/10 hover:bg-amber-500/35 border-amber-500/40 text-amber-300";
      case "business":
        return "bg-indigo-500/10 hover:bg-indigo-500/35 border-indigo-500/40 text-indigo-300";
      default:
        return "bg-slate-700/20 hover:bg-slate-700/50 border-slate-600/40 text-slate-300";
    }
  };

  return (
    <div className="w-full flex flex-col items-center p-4">
      {/* Legend */}
      <div className="flex flex-wrap gap-4 justify-center mb-8 p-3.5 bg-slate-950/40 border border-white/5 rounded-2xl max-w-lg w-full text-xs">
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded border border-slate-600/40 bg-slate-700/20"></div>
          <span className="text-slate-400 font-medium">Economy</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded border border-indigo-500/40 bg-indigo-500/10"></div>
          <span className="text-indigo-400 font-medium">Business</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded border border-amber-500/40 bg-amber-500/10"></div>
          <span className="text-amber-400 font-medium">First Class</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded border border-blue-400 bg-blue-600"></div>
          <span className="text-blue-400 font-medium">Selected</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded border border-slate-900 bg-slate-800/40"></div>
          <span className="text-slate-500 font-medium">Occupied</span>
        </div>
      </div>

      {/* Flight Path / Plane Shape Wrapper */}
      <div className="w-full overflow-x-auto pb-4 flex justify-center cursor-grab active:cursor-grabbing">
        <div className="min-w-[420px] max-w-[480px] w-full bg-slate-950/50 border border-white/5 rounded-t-[140px] rounded-b-[40px] p-6 relative">
          
          {/* Nose of the plane */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-8 w-14 h-8 bg-slate-950 border-t border-x border-white/5 rounded-t-full flex items-center justify-center">
            <div className="w-8 h-2.5 bg-blue-500/20 rounded-full"></div>
          </div>

          <div className="text-center text-[10px] uppercase tracking-widest text-slate-500 font-extrabold mb-6 mt-4">
            Flight Cabin Map
          </div>

          {/* Cabin Layout */}
          <div className="space-y-4">
            {rows.map((row) => {
              // Determine current row class category
              const rowClass = row <= 2 ? "First Class" : row <= 6 ? "Business" : "Economy";
              const isClassBoundary = row === 3 || row === 7;

              return (
                <div key={row}>
                  {isClassBoundary && (
                    <div className="flex items-center gap-2 my-4">
                      <div className="flex-1 h-px bg-white/5"></div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        {rowClass} Zone
                      </span>
                      <div className="flex-1 h-px bg-white/5"></div>
                    </div>
                  )}

                  <div className="grid grid-cols-7 gap-2.5 items-center justify-items-center">
                    {columns.map((col, colIdx) => {
                      if (col === "AISLE") {
                        return (
                          <span key={colIdx} className="text-[11px] font-bold text-slate-600 select-none">
                            {row}
                          </span>
                        );
                      }

                      const seat = getSeat(row, col);

                      // If seat doesn't exist in our map (e.g., C/D for first & business rows)
                      if (!seat) {
                        return <div key={colIdx} className="w-9 h-9"></div>;
                      }

                      const isSelected = seat.id === selectedSeatId;

                      return (
                        <div
                          key={seat.id}
                          className="relative"
                          onMouseEnter={() => setHoveredSeat(seat)}
                          onMouseLeave={() => setHoveredSeat(null)}
                        >
                          <button
                            disabled={!seat.is_available}
                            onClick={() => onSeatSelect(seat)}
                            className={`w-9 h-9 text-xs font-bold border rounded-lg flex items-center justify-center transition duration-200 ${getSeatColor(
                              seat
                            )}`}
                          >
                            {col}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Wings visualization */}
          <div className="absolute top-1/3 -left-12 -z-10 w-12 h-36 bg-slate-900/60 border-l border-y border-white/5 rounded-l-3xl transform skew-y-12 hidden md:block"></div>
          <div className="absolute top-1/3 -right-12 -z-10 w-12 h-36 bg-slate-900/60 border-r border-y border-white/5 rounded-r-3xl transform -skew-y-12 hidden md:block"></div>
        </div>
      </div>

      {/* Floating dynamic seat info card */}
      <div className="h-16 mt-6 flex items-center justify-center">
        {hoveredSeat ? (
          <div className="px-4 py-2.5 glass-panel rounded-xl text-center shadow-lg border-blue-500/10">
            <span className="font-bold text-sm text-slate-200">Seat {hoveredSeat.seat_number}</span>
            <span className="mx-2 text-slate-600">|</span>
            <span className="capitalize text-xs font-semibold text-slate-400">{hoveredSeat.class} Class</span>
            {hoveredSeat.extra_fee > 0 && (
              <>
                <span className="mx-2 text-slate-600">|</span>
                <span className="text-xs font-extrabold text-amber-400">+${hoveredSeat.extra_fee} fee</span>
              </>
            )}
            {!hoveredSeat.is_available && (
              <span className="ml-2 px-1.5 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 text-[10px] font-bold rounded">
                Occupied
              </span>
            )}
          </div>
        ) : selectedSeatId ? (
          (() => {
            const activeSeat = seats.find((s) => s.id === selectedSeatId);
            if (!activeSeat) return null;
            return (
              <div className="px-5 py-2 bg-blue-500/10 border border-blue-500/20 rounded-xl text-center">
                <p className="text-xs text-slate-400">
                  Selected Seat: <strong className="text-blue-400 text-sm">{activeSeat.seat_number}</strong> ({activeSeat.class}) 
                  {activeSeat.extra_fee > 0 ? ` • +$${activeSeat.extra_fee} fee` : ""}
                </p>
              </div>
            );
          })()
        ) : (
          <p className="text-xs text-slate-500 italic">Hover a seat for details. Tap to select.</p>
        )}
      </div>
    </div>
  );
}
