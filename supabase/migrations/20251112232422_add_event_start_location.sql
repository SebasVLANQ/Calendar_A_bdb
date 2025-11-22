/*
  # Add Event Start Location Field

  ## Changes
  - Add `event_start_location` column to `events` table to store Google Maps URLs
  
  ## Details
  1. New Column
    - `event_start_location` (text, nullable)
      - Stores Google Maps URL for event starting point
      - Optional field for backwards compatibility with existing events
      - Allows administrators and providers to specify where participants should arrive
  
  ## Notes
  - Field is optional to maintain backwards compatibility
  - Existing events will have NULL value for this field
  - No impact on existing event data or functionality
*/

-- Add event_start_location column to events table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'event_start_location'
  ) THEN
    ALTER TABLE events ADD COLUMN event_start_location text;
  END IF;
END $$;