-- Enable Row Level Security (RLS) on all tables
ALTER TABLE flights ENABLE ROW LEVEL SECURITY;
ALTER TABLE seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE passengers ENABLE ROW LEVEL SECURITY;
ALTER TABLE reschedules ENABLE ROW LEVEL SECURITY;

-- 1. Flights policies: read-only for everyone
CREATE POLICY select_flights ON flights
    FOR SELECT
    TO public
    USING (true);

-- 2. Seats policies: read-only for everyone
CREATE POLICY select_seats ON seats
    FOR SELECT
    TO public
    USING (true);

-- 3. Bookings policies: users can manage only their own bookings
CREATE POLICY manage_own_bookings ON bookings
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 4. Passengers policies: users can manage passengers belonging to their own bookings
CREATE POLICY manage_own_passengers ON passengers
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM bookings
            WHERE bookings.id = passengers.booking_id AND bookings.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM bookings
            WHERE bookings.id = passengers.booking_id AND bookings.user_id = auth.uid()
        )
    );

-- 5. Reschedules policies: users can read and write reschedules for their own bookings
CREATE POLICY manage_own_reschedules ON reschedules
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM bookings
            WHERE bookings.id = reschedules.booking_id AND bookings.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM bookings
            WHERE bookings.id = reschedules.booking_id AND bookings.user_id = auth.uid()
        )
    );
