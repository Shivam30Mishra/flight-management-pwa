-- Database Seed Script
DO $$
DECLARE
    f RECORD;
    i INT;
    seat_num TEXT;
BEGIN
    -- Clear existing data (order respects constraints)
    TRUNCATE reschedules, passengers, bookings, seats, flights CASCADE;

    -- Insert 8 flights across 4 routes (times are set starting May 24, 2026 onwards)
    INSERT INTO flights (id, flight_no, origin, destination, departs_at, arrives_at, aircraft_type, status, base_price) VALUES
    ('11111111-1111-1111-1111-111111111111', 'AA100', 'JFK', 'LHR', '2026-05-24 10:00:00+00', '2026-05-24 22:00:00+00', 'Boeing 777', 'scheduled', 550.00),
    ('22222222-2222-2222-2222-222222222222', 'AA101', 'LHR', 'JFK', '2026-05-25 14:00:00+00', '2026-05-26 02:00:00+00', 'Boeing 777', 'scheduled', 600.00),
    ('33333333-3333-3333-3333-333333333333', 'JL771', 'NRT', 'SYD', '2026-05-24 21:00:00+00', '2026-05-25 07:30:00+00', 'Boeing 787', 'scheduled', 800.00),
    ('44444444-4444-4444-4444-444444444444', 'JL772', 'SYD', 'NRT', '2026-05-26 09:00:00+00', '2026-05-26 19:30:00+00', 'Boeing 787', 'scheduled', 750.00),
    ('55555555-5555-5555-5555-555555555555', 'EK073', 'DXB', 'CDG', '2026-05-25 08:00:00+00', '2026-05-25 13:30:00+00', 'Airbus A380', 'scheduled', 700.00),
    ('66666666-6666-6666-6666-666666666666', 'EK074', 'CDG', 'DXB', '2026-05-26 15:30:00+00', '2026-05-26 23:00:00+00', 'Airbus A380', 'scheduled', 720.00),
    ('77777777-7777-7777-7777-777777777777', 'HA001', 'LAX', 'HNL', '2026-05-25 09:30:00+00', '2026-05-25 15:30:00+00', 'Airbus A330', 'scheduled', 350.00),
    ('88888888-8888-8888-8888-888888888888', 'HA002', 'HNL', 'LAX', '2026-05-26 12:00:00+00', '2026-05-26 20:00:00+00', 'Airbus A330', 'scheduled', 380.00);

    -- Loop through all flights to insert seats
    FOR f IN SELECT id FROM flights LOOP
        -- First Class: Rows 1 to 2, Letters A, B, E, F (4 seats per row) = 8 seats
        FOR i IN 1..2 LOOP
            FOR seat_num IN SELECT unnest(ARRAY['A', 'B', 'E', 'F']) LOOP
                INSERT INTO seats (flight_id, seat_number, class, is_available, extra_fee)
                VALUES (f.id, i::text || seat_num, 'first', TRUE, 150.00);
            END LOOP;
        END LOOP;

        -- Business Class: Rows 3 to 6, Letters A, B, E, F (4 seats per row) = 16 seats
        FOR i IN 3..6 LOOP
            FOR seat_num IN SELECT unnest(ARRAY['A', 'B', 'E', 'F']) LOOP
                INSERT INTO seats (flight_id, seat_number, class, is_available, extra_fee)
                VALUES (f.id, i::text || seat_num, 'business', TRUE, 50.00);
            END LOOP;
        END LOOP;

        -- Economy Class: Rows 7 to 14, Letters A, B, C, D, E, F (6 seats per row) = 48 seats
        FOR i IN 7..14 LOOP
            FOR seat_num IN SELECT unnest(ARRAY['A', 'B', 'C', 'D', 'E', 'F']) LOOP
                INSERT INTO seats (flight_id, seat_number, class, is_available, extra_fee)
                VALUES (f.id, i::text || seat_num, 'economy', TRUE, 0.00);
            END LOOP;
        END LOOP;
    END LOOP;
END;
$$;
