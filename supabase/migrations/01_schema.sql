-- Create flights table
CREATE TABLE flights (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flight_no TEXT NOT NULL,
    origin TEXT NOT NULL,
    destination TEXT NOT NULL,
    departs_at TIMESTAMPTZ NOT NULL,
    arrives_at TIMESTAMPTZ NOT NULL,
    aircraft_type TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('scheduled', 'delayed', 'departed', 'arrived', 'cancelled')),
    base_price NUMERIC NOT NULL CHECK (base_price >= 0),
    UNIQUE (flight_no, departs_at)
);

-- Create seats table
CREATE TABLE seats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flight_id UUID NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
    seat_number TEXT NOT NULL,
    class TEXT NOT NULL CHECK (class IN ('economy', 'business', 'first')),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    extra_fee NUMERIC NOT NULL DEFAULT 0 CHECK (extra_fee >= 0),
    UNIQUE (flight_id, seat_number)
);

-- Create bookings table
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    flight_id UUID NOT NULL REFERENCES flights(id) ON DELETE RESTRICT,
    seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'rescheduled', 'cancelled')),
    booked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    total_price NUMERIC NOT NULL CHECK (total_price >= 0),
    pnr_code TEXT NOT NULL UNIQUE,
    UNIQUE (flight_id, seat_id)
);

-- Create passengers table
CREATE TABLE passengers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    passport_no TEXT NOT NULL,
    nationality TEXT NOT NULL,
    dob DATE NOT NULL
);

-- Create reschedules table
CREATE TABLE reschedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    old_flight_id UUID NOT NULL REFERENCES flights(id) ON DELETE RESTRICT,
    new_flight_id UUID NOT NULL REFERENCES flights(id) ON DELETE RESTRICT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    fee_charged NUMERIC NOT NULL DEFAULT 0 CHECK (fee_charged >= 0)
);
