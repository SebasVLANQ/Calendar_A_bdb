/*
  # Fix Seat Management Permissions for Registered Users

  ## Problem
  Trigger functions that manage seat availability execute with the permissions of the user
  who invokes them (regular users). When regular users create registrations, the triggers
  attempt to UPDATE the events table, but RLS policies only allow admins and event
  owners/providers to update events. This causes the seat management to fail silently
  for registered users.

  ## Solution
  Add SECURITY DEFINER to all seat management trigger functions. This makes the functions
  execute with the permissions of the function owner (postgres superuser) rather than the
  invoking user, allowing them to bypass RLS policies and update the events table correctly.

  ## Changes
  - Recreate check_seats_available_before_registration() with SECURITY DEFINER
  - Recreate update_event_seats_on_registration_insert() with SECURITY DEFINER
  - Recreate update_event_seats_on_registration_delete() with SECURITY DEFINER
  - Recreate update_event_seats_on_registration_update() with SECURITY DEFINER

  ## Security Note
  SECURITY DEFINER is safe here because:
  1. Functions only modify events table based on event_registrations table changes
  2. RLS policies on event_registrations already restrict who can create/modify registrations
  3. Functions include validation logic to prevent invalid operations
  4. No user input is directly used in SQL queries (no SQL injection risk)
*/

-- ============================================================================
-- VALIDATION FUNCTION - Check seats before registration
-- ============================================================================

CREATE OR REPLACE FUNCTION check_seats_available_before_registration()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  available_seats integer;
  event_status text;
BEGIN
  -- Get current seats_available and status for the event
  SELECT seats_available, status INTO available_seats, event_status
  FROM events
  WHERE id = NEW.event_id
  FOR UPDATE;

  -- Check if event is cancelled
  IF event_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot register for a cancelled event';
  END IF;

  -- Check if event is completed
  IF event_status = 'completed' THEN
    RAISE EXCEPTION 'Cannot register for a completed event';
  END IF;

  -- Check if enough seats are available
  IF available_seats < NEW.seats_requested THEN
    RAISE EXCEPTION 'Insufficient seats available. Requested: %, Available: %',
      NEW.seats_requested, available_seats;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- UPDATE FUNCTION - Decrement seats on registration insert
-- ============================================================================

CREATE OR REPLACE FUNCTION update_event_seats_on_registration_insert()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_seats_available integer;
BEGIN
  -- Update the event's seats_available
  UPDATE events
  SET seats_available = seats_available - NEW.seats_requested
  WHERE id = NEW.event_id
  RETURNING seats_available INTO new_seats_available;

  -- If seats_available is now 0, set status to fully-booked
  IF new_seats_available = 0 THEN
    UPDATE events
    SET status = 'fully-booked'
    WHERE id = NEW.event_id AND status = 'available';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- UPDATE FUNCTION - Increment seats on registration delete
-- ============================================================================

CREATE OR REPLACE FUNCTION update_event_seats_on_registration_delete()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_seats_available integer;
  event_total_seats integer;
BEGIN
  -- Update the event's seats_available
  UPDATE events
  SET seats_available = LEAST(seats_available + OLD.seats_requested, total_seats)
  WHERE id = OLD.event_id
  RETURNING seats_available, total_seats INTO new_seats_available, event_total_seats;

  -- If seats became available and event was fully-booked, set status to available
  IF new_seats_available > 0 THEN
    UPDATE events
    SET status = 'available'
    WHERE id = OLD.event_id AND status = 'fully-booked';
  END IF;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- UPDATE FUNCTION - Handle seats_requested changes
-- ============================================================================

CREATE OR REPLACE FUNCTION update_event_seats_on_registration_update()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  seats_difference integer;
  available_seats integer;
  new_seats_available integer;
BEGIN
  -- Only process if seats_requested changed
  IF OLD.seats_requested = NEW.seats_requested THEN
    RETURN NEW;
  END IF;

  -- Calculate the difference
  seats_difference := NEW.seats_requested - OLD.seats_requested;

  -- Get current seats_available
  SELECT seats_available INTO available_seats
  FROM events
  WHERE id = NEW.event_id
  FOR UPDATE;

  -- Check if the increase is possible
  IF seats_difference > 0 AND available_seats < seats_difference THEN
    RAISE EXCEPTION 'Insufficient seats available for update. Requested increase: %, Available: %',
      seats_difference, available_seats;
  END IF;

  -- Update seats_available
  UPDATE events
  SET seats_available = seats_available - seats_difference
  WHERE id = NEW.event_id
  RETURNING seats_available INTO new_seats_available;

  -- Update status based on new availability
  IF new_seats_available = 0 THEN
    UPDATE events
    SET status = 'fully-booked'
    WHERE id = NEW.event_id AND status = 'available';
  ELSIF new_seats_available > 0 THEN
    UPDATE events
    SET status = 'available'
    WHERE id = NEW.event_id AND status = 'fully-booked';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- UPDATE COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON FUNCTION check_seats_available_before_registration() IS
  'Validates seat availability before allowing a new registration. Executes with SECURITY DEFINER to bypass RLS.';

COMMENT ON FUNCTION update_event_seats_on_registration_insert() IS
  'Automatically decrements seats_available when a registration is created. Executes with SECURITY DEFINER to bypass RLS.';

COMMENT ON FUNCTION update_event_seats_on_registration_delete() IS
  'Automatically increments seats_available when a registration is deleted. Executes with SECURITY DEFINER to bypass RLS.';

COMMENT ON FUNCTION update_event_seats_on_registration_update() IS
  'Handles changes to seats_requested in existing registrations. Executes with SECURITY DEFINER to bypass RLS.';
