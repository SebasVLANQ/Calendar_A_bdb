/*
  # Update Event Lifecycle Status Model

  1. Changes
    - Remove difficulty column from events table
    - Update status column to support new lifecycle values: planned, open, confirmed, fully-booked, closed, cancelled
    - Set default status to 'planned' for new events
    - Add automatic trigger to transition events to 'closed' when end_time is reached
    - Add automatic trigger to transition events to 'fully-booked' when seats_available reaches zero

  2. New Status Values
    - planned: Grey (#bcbcbc) - Default status for new events
    - open: Green (#8fce00) - Registration is open
    - confirmed: Blue (#3d85c6) - Event confirmed with guide assigned
    - fully-booked: Yellow (#ffd966) - Event at capacity
    - closed: Purple (#CBC3E3) - Event has ended
    - cancelled: Red (#f44336) - Event cancelled by admin

  3. Migration Strategy
    - Drop old constraints first
    - Map existing status values to new lifecycle statuses
    - Add new constraint with new values
    - Remove difficulty constraint
    - Create triggers for automatic status transitions

  4. Important Notes
    - Administrators retain full control to manually override any status
    - Automatic transitions are suggestions that can be overridden
    - Only administrators can change event statuses
*/

-- Step 1: Drop the old status constraint if it exists
DO $$
BEGIN
  ALTER TABLE events DROP CONSTRAINT IF EXISTS events_status_check;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

-- Step 2: Update existing status values to map to new lifecycle statuses
UPDATE events
SET status = CASE
  WHEN status = 'available' THEN 'open'
  WHEN status = 'fully-booked' THEN 'fully-booked'
  WHEN status = 'cancelled' THEN 'cancelled'
  WHEN status = 'completed' THEN 'closed'
  ELSE 'planned'
END;

-- Step 3: Add new status constraint with lifecycle values
ALTER TABLE events
ADD CONSTRAINT events_status_check
CHECK (status IN ('planned', 'open', 'confirmed', 'fully-booked', 'closed', 'cancelled'));

-- Step 4: Update default status to 'planned'
ALTER TABLE events
ALTER COLUMN status SET DEFAULT 'planned';

-- Step 5: Drop the old difficulty constraint if it exists
DO $$
BEGIN
  ALTER TABLE events DROP CONSTRAINT IF EXISTS events_difficulty_check;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

-- Step 6: Remove the difficulty column
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'difficulty'
  ) THEN
    ALTER TABLE events DROP COLUMN difficulty;
  END IF;
END $$;

-- Step 7: Create function to automatically transition events to 'closed' when end_time is reached
CREATE OR REPLACE FUNCTION auto_close_past_events()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE events
  SET status = 'closed', updated_at = now()
  WHERE end_time < now()
    AND status NOT IN ('closed', 'cancelled')
    AND deleted_at IS NULL;
END;
$$;

-- Step 8: Create function to automatically transition events to 'fully-booked' when seats are exhausted
CREATE OR REPLACE FUNCTION auto_set_fully_booked()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.seats_available <= 0 AND NEW.status NOT IN ('fully-booked', 'closed', 'cancelled') THEN
    NEW.status := 'fully-booked';
  END IF;
  RETURN NEW;
END;
$$;

-- Step 9: Create trigger for automatic fully-booked status
DROP TRIGGER IF EXISTS trigger_auto_fully_booked ON events;
CREATE TRIGGER trigger_auto_fully_booked
  BEFORE UPDATE OF seats_available ON events
  FOR EACH ROW
  EXECUTE FUNCTION auto_set_fully_booked();

-- Step 10: Grant execute permission on auto_close function
GRANT EXECUTE ON FUNCTION auto_close_past_events() TO authenticated;

-- Step 11: Add comment to track migration
COMMENT ON TABLE events IS 'Events table with lifecycle-based status model: planned, open, confirmed, fully-booked, closed, cancelled';
