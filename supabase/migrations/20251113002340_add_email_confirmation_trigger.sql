/*
  # Add Database Trigger for Event Confirmation Emails

  ## Overview
  This migration creates a PostgreSQL trigger that automatically sends confirmation emails
  when users register for events. The trigger invokes a Supabase Edge Function via HTTP.

  ## Changes

  1. New Function: send_event_confirmation_email_trigger()
    - Triggered AFTER INSERT on event_registrations table
    - Makes HTTP request to Edge Function to send confirmation email
    - Passes registration_id and language to Edge Function
    - Uses pg_net extension for async HTTP requests

  2. New Trigger: trigger_send_event_confirmation_email
    - Executes the trigger function after each new registration
    - Runs asynchronously to avoid blocking registration transaction

  ## Requirements
  - pg_net extension must be enabled
  - Edge Function must be deployed at: /functions/v1/send-event-confirmation
  - BREVO_SMTP_KEY must be configured in Edge Function secrets

  ## Notes
  - Trigger runs after registration completes successfully
  - Email sending failures do not block the registration
  - All email attempts are logged in email_confirmations table
  - Language preference is captured at registration time
*/

-- Enable pg_net extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Create trigger function to send confirmation email
CREATE OR REPLACE FUNCTION send_event_confirmation_email_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  request_id bigint;
  function_url text;
BEGIN
  -- Get the Supabase project URL
  function_url := current_setting('app.settings.supabase_url', true);
  
  -- Fallback to SUPABASE_URL if app setting not available
  IF function_url IS NULL OR function_url = '' THEN
    function_url := 'https://lotrhppmxmtowhnstfxt.supabase.co';
  END IF;
  
  -- Build the Edge Function URL
  function_url := function_url || '/functions/v1/send-event-confirmation';
  
  -- Make async HTTP POST request to Edge Function
  SELECT net.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('request.headers')::json->>'authorization'
    ),
    body := jsonb_build_object(
      'registration_id', NEW.id::text,
      'language', COALESCE(NEW.language, 'es')
    )
  ) INTO request_id;
  
  -- Log the request (optional, for debugging)
  RAISE NOTICE 'Email confirmation request sent for registration %', NEW.id;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the transaction
    RAISE WARNING 'Failed to trigger email confirmation: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trigger_send_event_confirmation_email ON event_registrations;

-- Create trigger on event_registrations table
CREATE TRIGGER trigger_send_event_confirmation_email
  AFTER INSERT ON event_registrations
  FOR EACH ROW
  EXECUTE FUNCTION send_event_confirmation_email_trigger();

-- Add helpful comments
COMMENT ON FUNCTION send_event_confirmation_email_trigger() IS 'Triggers confirmation email send via Edge Function when user registers for an event';
COMMENT ON TRIGGER trigger_send_event_confirmation_email ON event_registrations IS 'Automatically sends confirmation email after event registration';
