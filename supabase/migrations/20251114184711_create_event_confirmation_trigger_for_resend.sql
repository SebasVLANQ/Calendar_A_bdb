/*
  # Create Event Confirmation Email Trigger for Resend Integration

  ## Overview
  This migration creates a database trigger that automatically sends event confirmation emails
  via Resend when users register for events. The trigger calls a Supabase Edge Function that
  handles email delivery using the Resend API.

  ## Changes

  1. Create Trigger Function
    - Function: send_event_registration_confirmation_trigger()
    - Fires after INSERT on event_registrations table
    - Makes HTTP POST request to Edge Function using pg_net extension
    - Passes registration_id to Edge Function for data retrieval
    - Handles errors gracefully to prevent registration failure if email fails

  2. Create Trigger
    - Trigger: trigger_send_event_registration_confirmation
    - Event: AFTER INSERT on event_registrations
    - For each new registration row
    - Calls trigger function to initiate email sending process

  3. Security & Configuration
    - Uses SECURITY DEFINER to execute with elevated privileges
    - Retrieves Supabase URL and service role key from environment
    - Falls back to hardcoded values if environment variables unavailable
    - Includes comprehensive error handling and logging
    - Transaction continues even if email sending fails

  ## Requirements
  - pg_net extension must be installed (in extensions schema)
  - Edge Function 'send-event-registration-confirmation' must be deployed
  - RESEND_API_KEY must be configured in Edge Function environment
  - FROM_EMAIL must be configured in Edge Function environment

  ## Notes
  - Trigger executes asynchronously to avoid blocking registration
  - Email failures are logged but don't prevent successful registration
  - Service role key provides Edge Function with database access
  - Edge Function performs all data retrieval and email formatting
*/

-- Ensure pg_net extension is installed
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Drop existing trigger and function if they exist
DROP TRIGGER IF EXISTS trigger_send_event_registration_confirmation ON event_registrations;
DROP FUNCTION IF EXISTS send_event_registration_confirmation_trigger() CASCADE;

-- Create trigger function
CREATE OR REPLACE FUNCTION send_event_registration_confirmation_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  request_id bigint;
  function_url text;
  service_role_key text;
BEGIN
  -- Get the Supabase project URL from environment
  function_url := current_setting('app.settings.supabase_url', true);
  
  -- Fallback to hardcoded URL if environment setting not available
  IF function_url IS NULL OR function_url = '' THEN
    function_url := 'https://lotrhppmxmtowhnstfxt.supabase.co';
  END IF;
  
  -- Build the Edge Function URL
  function_url := function_url || '/functions/v1/send-event-registration-confirmation';
  
  -- Get service role key from environment
  service_role_key := current_setting('app.settings.service_role_key', true);
  
  -- Fallback to anon key if service role key not available
  IF service_role_key IS NULL OR service_role_key = '' THEN
    service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxvdHJocHBteG10b3dobnN0Znh0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI4OTExNDUsImV4cCI6MjA3ODQ2NzE0NX0.Jm3CpX4x1RmN-jDCrbN4AYhequJgsJlK2nHLzsgT8zE';
  END IF;
  
  -- Log the email confirmation attempt
  RAISE NOTICE 'Triggering event registration confirmation email for registration ID: %', NEW.id;
  RAISE NOTICE 'Edge Function URL: %', function_url;
  
  -- Make async HTTP POST request to Edge Function using pg_net
  SELECT extensions.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := jsonb_build_object(
      'registration_id', NEW.id::text
    )
  ) INTO request_id;
  
  -- Log successful HTTP request
  RAISE NOTICE 'Event confirmation email HTTP request sent with request ID: %', request_id;
  
  -- Return the new row to continue transaction
  RETURN NEW;
  
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the registration transaction
    RAISE WARNING 'Failed to send event confirmation email for registration %: % (SQLSTATE: %)', 
      NEW.id, SQLERRM, SQLSTATE;
    
    -- Return NEW to allow registration to complete
    RETURN NEW;
END;
$$;

-- Create trigger on event_registrations table
CREATE TRIGGER trigger_send_event_registration_confirmation
  AFTER INSERT ON event_registrations
  FOR EACH ROW
  EXECUTE FUNCTION send_event_registration_confirmation_trigger();

-- Add helpful comments
COMMENT ON FUNCTION send_event_registration_confirmation_trigger() IS 
'Trigger function that sends HTTP request to Edge Function to send event confirmation emails via Resend. Uses pg_net extension with service role authentication. Errors are logged but do not block registration.';

COMMENT ON TRIGGER trigger_send_event_registration_confirmation ON event_registrations IS 
'Automatically sends event registration confirmation email via Resend Edge Function after new registration is created';

-- Log successful migration
DO $$
BEGIN
  RAISE NOTICE '=======================================================';
  RAISE NOTICE 'Event confirmation email trigger created successfully';
  RAISE NOTICE '=======================================================';
  RAISE NOTICE 'Edge Function: send-event-registration-confirmation';
  RAISE NOTICE 'Trigger: trigger_send_event_registration_confirmation';
  RAISE NOTICE 'Table: event_registrations';
  RAISE NOTICE '';
  RAISE NOTICE 'IMPORTANT: Ensure the following are configured:';
  RAISE NOTICE '1. Deploy Edge Function: send-event-registration-confirmation';
  RAISE NOTICE '2. Set RESEND_API_KEY in Edge Function secrets';
  RAISE NOTICE '3. Set FROM_EMAIL in Edge Function secrets';
  RAISE NOTICE '=======================================================';
END $$;
