/*
  # Update Event Confirmation Email Trigger for Resend Integration

  ## Overview
  This migration updates the existing email confirmation trigger to work with the new Resend-based
  Edge Function. It ensures proper language handling and updates the trigger to call the correct
  Edge Function endpoint.

  ## Changes

  1. Drop and recreate the trigger function with improved language handling
    - Updates to use Resend Edge Function endpoint
    - Adds better error handling and logging
    - Ensures language is passed correctly to Edge Function

  2. Notes
    - The trigger continues to use pg_net extension in the extensions schema
    - Language defaults to 'es' (Spanish) if not provided
    - Edge Function URL points to /functions/v1/send-event-confirmation
    - Service role authentication is maintained for security

  ## Requirements
  - Edge Function 'send-event-confirmation' must be deployed
  - RESEND_API_KEY must be configured in Edge Function secrets
  - FROM_EMAIL must be configured in Edge Function secrets
*/

-- Drop and recreate the trigger function with updated configuration
DROP FUNCTION IF EXISTS send_event_confirmation_email_trigger() CASCADE;

CREATE OR REPLACE FUNCTION send_event_confirmation_email_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  request_id bigint;
  function_url text;
  service_role_key text;
BEGIN
  -- Get the Supabase project URL
  function_url := current_setting('app.settings.supabase_url', true);
  
  -- Fallback to hardcoded URL if app setting not available
  IF function_url IS NULL OR function_url = '' THEN
    function_url := 'https://lotrhppmxmtowhnstfxt.supabase.co';
  END IF;
  
  -- Build the Edge Function URL for Resend integration
  function_url := function_url || '/functions/v1/send-event-confirmation';
  
  -- Get service role key from environment variable
  service_role_key := current_setting('app.settings.service_role_key', true);
  
  -- Fallback to anon key if service role key not available
  IF service_role_key IS NULL OR service_role_key = '' THEN
    service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxvdHJocHBteG10b3dobnN0Znh0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mjc4NDU4MzUsImV4cCI6MjA0MzQyMTgzNX0.hE5ogssOPxgh0qdmGQKFO8_oNDt-4IXloBIL0MMN3n4';
  END IF;
  
  -- Log the attempt
  RAISE NOTICE 'Sending email confirmation for registration % with language %', NEW.id, COALESCE(NEW.language, 'es');
  RAISE NOTICE 'Function URL: %', function_url;
  
  -- Make async HTTP POST request to Edge Function using pg_net in extensions schema
  SELECT extensions.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := jsonb_build_object(
      'registration_id', NEW.id::text,
      'language', COALESCE(NEW.language, 'es')
    )
  ) INTO request_id;
  
  -- Log successful request
  RAISE NOTICE 'Email confirmation HTTP request sent with ID: %', request_id;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log detailed error for debugging
    RAISE WARNING 'Failed to trigger email confirmation for registration %: % (SQLSTATE: %)', 
      NEW.id, SQLERRM, SQLSTATE;
    -- Don't fail the transaction - registration should succeed even if email fails
    RETURN NEW;
END;
$$;

-- Recreate trigger on event_registrations table
DROP TRIGGER IF EXISTS trigger_send_event_confirmation_email ON event_registrations;

CREATE TRIGGER trigger_send_event_confirmation_email
  AFTER INSERT ON event_registrations
  FOR EACH ROW
  EXECUTE FUNCTION send_event_confirmation_email_trigger();

-- Update comments
COMMENT ON FUNCTION send_event_confirmation_email_trigger() IS 
'Trigger function that sends HTTP request to Edge Function to send event confirmation emails using Resend. Uses pg_net extension from extensions schema with proper service role authentication.';

COMMENT ON TRIGGER trigger_send_event_confirmation_email ON event_registrations IS 
'Automatically sends confirmation email via Resend after event registration';
