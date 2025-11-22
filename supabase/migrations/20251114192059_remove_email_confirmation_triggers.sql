/*
  # Remove Email Confirmation Trigger Infrastructure
  
  ## Overview
  This migration removes the database trigger system for email confirmations
  since Edge Functions cannot be deployed in Bolt-managed databases. Email
  confirmations will now be handled by the frontend application using direct
  Resend API integration.
  
  ## Changes
  
  1. Drop Trigger and Function
    - Remove trigger_send_event_registration_confirmation trigger
    - Remove send_event_registration_confirmation_trigger() function
    - These are no longer needed with frontend email integration
  
  2. Remove pg_net Extension
    - Drop pg_net extension as it's no longer required
    - Clean up any related schema grants
  
  3. Preserve Data Structures
    - Keep all tables intact (events, event_registrations, user_profiles)
    - Maintain all RLS policies
    - No data loss or disruption to existing functionality
  
  ## Notes
  - Event registrations will continue to work normally
  - Email confirmations will be sent from the frontend application
  - This migration is idempotent and safe to run multiple times
  - No impact on existing user data or event registrations
*/

-- Drop the trigger first
DROP TRIGGER IF EXISTS trigger_send_event_registration_confirmation ON event_registrations;

-- Drop the trigger function
DROP FUNCTION IF EXISTS send_event_registration_confirmation_trigger() CASCADE;

-- Remove pg_net extension (no longer needed)
DROP EXTENSION IF EXISTS pg_net CASCADE;

-- Log successful cleanup
DO $$
BEGIN
  RAISE NOTICE '=======================================================';
  RAISE NOTICE 'Email confirmation trigger infrastructure removed';
  RAISE NOTICE '=======================================================';
  RAISE NOTICE 'Trigger: trigger_send_event_registration_confirmation - REMOVED';
  RAISE NOTICE 'Function: send_event_registration_confirmation_trigger() - REMOVED';
  RAISE NOTICE 'Extension: pg_net - REMOVED';
  RAISE NOTICE '';
  RAISE NOTICE 'Email confirmations will now be handled by frontend application';
  RAISE NOTICE 'Event registration system continues to function normally';
  RAISE NOTICE '=======================================================';
END $$;
