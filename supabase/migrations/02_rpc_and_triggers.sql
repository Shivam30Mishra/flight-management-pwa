-- Trigger to prevent cancellations within 2 hours of departure
CREATE OR REPLACE FUNCTION check_cancellation_time()
RETURNS TRIGGER AS $$
DECLARE
    v_departs_at TIMESTAMPTZ;
END_CHECK TEXT;
BEGIN
    -- Check if booking status is changing to 'cancelled'
    IF NEW.status = 'cancelled' AND OLD.status != 'cancelled' THEN
        SELECT departs_at INTO v_departs_at
        FROM flights
        WHERE id = OLD.flight_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Flight not found for this booking.';
        END IF;

        -- Prevent cancellation if departs_at - now() is less than 2 hours
        IF (v_departs_at - now()) < INTERVAL '2 hours' THEN
            RAISE EXCEPTION 'Cancellations within 2 hours of departure are rejected.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER enforce_cancellation_time
BEFORE UPDATE ON bookings
FOR EACH ROW
EXECUTE FUNCTION check_cancellation_time();


-- RPC to safely reserve a seat (prevents double-booking race conditions)
CREATE OR REPLACE FUNCTION reserve_seat(
    p_flight_id UUID,
    p_seat_id UUID,
    p_user_id UUID,
    p_passenger_name TEXT,
    p_passport_no TEXT,
    p_nationality TEXT,
    p_dob DATE,
    p_base_price NUMERIC,
    p_extra_fee NUMERIC
) RETURNS JSONB SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_is_available BOOLEAN;
    v_booking_id UUID;
    v_pnr TEXT;
    v_total_price NUMERIC;
BEGIN
    -- Row-lock the seat for update to prevent concurrent reservation
    SELECT is_available INTO v_is_available
    FROM seats
    WHERE id = p_seat_id AND flight_id = p_flight_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Seat not found');
    END IF;

    IF NOT v_is_available THEN
        RETURN jsonb_build_object('success', false, 'message', 'Seat is already occupied');
    END IF;

    -- Generate a unique 6-character PNR code
    v_pnr := upper(substring(md5(random()::text) from 1 for 6));
    v_total_price := p_base_price + p_extra_fee;

    -- Set seat status to occupied
    UPDATE seats
    SET is_available = false
    WHERE id = p_seat_id;

    -- Insert the booking
    INSERT INTO bookings (user_id, flight_id, seat_id, status, booked_at, total_price, pnr_code)
    VALUES (p_user_id, p_flight_id, p_seat_id, 'confirmed', now(), v_total_price, v_pnr)
    RETURNING id INTO v_booking_id;

    -- Insert the passenger details
    INSERT INTO passengers (booking_id, full_name, passport_no, nationality, dob)
    VALUES (v_booking_id, p_passenger_name, p_passport_no, p_nationality, p_dob);

    RETURN jsonb_build_object(
        'success', true,
        'booking_id', v_booking_id,
        'pnr_code', v_pnr,
        'total_price', v_total_price
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;


-- RPC to safely cancel a booking and free the associated seat atomically
CREATE OR REPLACE FUNCTION cancel_booking(
    p_booking_id UUID,
    p_user_id UUID
) RETURNS JSONB SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_seat_id UUID;
    v_booking_status TEXT;
BEGIN
    -- Verify booking exists and belongs to the user
    SELECT seat_id, status INTO v_seat_id, v_booking_status
    FROM bookings
    WHERE id = p_booking_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Booking not found or access denied');
    END IF;

    IF v_booking_status = 'cancelled' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Booking is already cancelled');
    END IF;

    -- Update booking status to 'cancelled' (this will fire the check_cancellation_time trigger)
    UPDATE bookings
    SET status = 'cancelled'
    WHERE id = p_booking_id;

    -- Free the seat
    UPDATE seats
    SET is_available = true
    WHERE id = v_seat_id;

    RETURN jsonb_build_object('success', true, 'message', 'Booking cancelled successfully');
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;


-- RPC to reschedule a booking, release the old seat, lock the new seat, charge fee, and update details
CREATE OR REPLACE FUNCTION reschedule_booking(
    p_booking_id UUID,
    p_user_id UUID,
    p_new_flight_id UUID,
    p_new_seat_id UUID,
    p_fee_charged NUMERIC
) RETURNS JSONB SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_old_flight_id UUID;
    v_old_seat_id UUID;
    v_old_status TEXT;
    v_new_seat_available BOOLEAN;
BEGIN
    -- Lock old booking for update
    SELECT flight_id, seat_id, status INTO v_old_flight_id, v_old_seat_id, v_old_status
    FROM bookings
    WHERE id = p_booking_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Booking not found or access denied');
    END IF;

    IF v_old_status = 'cancelled' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Cannot reschedule a cancelled booking');
    END IF;

    -- Lock and verify the new seat
    SELECT is_available INTO v_new_seat_available
    FROM seats
    WHERE id = p_new_seat_id AND flight_id = p_new_flight_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Selected seat not found on new flight');
    END IF;

    IF NOT v_new_seat_available THEN
        RETURN jsonb_build_object('success', false, 'message', 'Selected seat is already occupied');
    END IF;

    -- Free the old seat
    UPDATE seats
    SET is_available = true
    WHERE id = v_old_seat_id;

    -- Occupy the new seat
    UPDATE seats
    SET is_available = false
    WHERE id = p_new_seat_id;

    -- Insert audit log into reschedules
    INSERT INTO reschedules (booking_id, old_flight_id, new_flight_id, requested_at, fee_charged)
    VALUES (p_booking_id, v_old_flight_id, p_new_flight_id, now(), p_fee_charged);

    -- Update the booking
    UPDATE bookings
    SET flight_id = p_new_flight_id,
        seat_id = p_new_seat_id,
        status = 'rescheduled',
        total_price = total_price + p_fee_charged
    WHERE id = p_booking_id;

    RETURN jsonb_build_object('success', true, 'message', 'Rescheduled successfully');
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;
