/*
  # Remove Edge Function Triggers and Email Confirmation System
  
  ## Overview
  This migration removes all database triggers and functions that were calling 
  non-existent Supabase Edge Functions (send-event-confirmation and send-simple-confirmation).
  Since the Edge Functions cannot be deleted through the Bolt management panel, we're removing
  all database-side dependencies to prevent errors.
  
  ## Changes
  
  1. Drop Trigger and Function
    - Remove trigger_send_event_confirmation_email trigger from event_registrations table
    - Remove send_event_confirmation_email_trigger() function
    - These were making HTTP calls to Edge Functions that need to be removed
  
  2. Preserve Data Structures
    - Keep email_confirmations table (may be useful for future implementation)
    - Keep language field in event_registrations table (useful for UI/future features)
    - Update RLS policies to remove service_role specific policies (no longer needed)
  
  3. Clean Up pg_net Extension
    - Remove pg_net extension as it's no longer needed
    - Remove related schema grants and permissions
  
  ## Notes
  - Event registrations will continue to work normally
  - No automatic email confirmations will be sent
  - All data structures preserved for potential future use
  - This migration is idempotent and safe to run multiple times
*/

-- Drop the trigger first
DROP TRIGGER IF EXISTS trigger_send_event_confirmation_email ON event_registrations;

-- Drop the trigger function
DROP FUNCTION IF EXISTS send_event_confirmation_email_trigger() CASCADE;

-- Remove pg_net extension (no longer needed)
DROP EXTENSION IF EXISTS pg_net CASCADE;

-- Update email_confirmations table RLS policies
-- Remove service_role specific policies since Edge Functions won't be writing to this table

DROP POLICY IF EXISTS "Service role can insert email confirmations" ON email_confirmations;
DROP POLICY IF EXISTS "Service role can update email confirmations" ON email_confirmations;

-- Update table comment to reflect current state
COMMENT ON TABLE email_confirmations IS 
'Email confirmation tracking table - preserved for future implementation. Currently not actively used.';

COMMENT ON COLUMN email_confirmations.delivery_status IS 
'Email delivery status: pending, sent, or failed - for future use';

-- Log successful cleanup
DO $$
BEGIN
  RAISE NOTICE 'Successfully removed Edge Function triggers and cleaned up email confirmation system';
  RAISE NOTICE 'Preserved: email_confirmations table and language field for future use';
  RAISE NOTICE 'Event registration system will continue to function normally';
END $$;
