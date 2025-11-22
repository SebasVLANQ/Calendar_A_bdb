/*
  # Add Language Field and Email Confirmations Tracking

  ## Overview
  This migration adds language support to event registrations and creates an email confirmations tracking table
  to support bilingual event confirmation emails sent via Brevo SMTP.

  ## Changes

  1. New Columns Added to event_registrations
    - `language` (varchar) - Stores user's language preference at booking time ('en' or 'es')
      - Default: 'es' (Spanish)
      - Used to determine which email template to send

  2. New Table: email_confirmations
    - `id` (uuid, primary key) - Unique identifier for email confirmation record
    - `registration_id` (uuid, foreign key) - Links to event_registrations table
    - `email_address` (text) - Recipient email address
    - `language` (varchar) - Language of email sent ('en' or 'es')
    - `sent_at` (timestamptz) - Timestamp when email was sent
    - `delivery_status` (varchar) - Status: 'sent', 'failed', 'pending'
    - `error_message` (text) - Error details if delivery failed
    - `created_at` (timestamptz) - Record creation timestamp

  ## Security
  - Enable RLS on email_confirmations table
  - Only authenticated users can view their own email confirmations
  - Admin users can view all email confirmations

  ## Notes
  - Language field allows tracking user preference at time of booking
  - Email confirmations table provides audit trail for email delivery
  - Foreign key cascade ensures data integrity when registrations are deleted
*/

-- Add language column to event_registrations table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'event_registrations' AND column_name = 'language'
  ) THEN
    ALTER TABLE event_registrations 
    ADD COLUMN language VARCHAR(2) DEFAULT 'es' NOT NULL;
  END IF;
END $$;

-- Create email_confirmations table
CREATE TABLE IF NOT EXISTS email_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE,
  email_address TEXT NOT NULL,
  language VARCHAR(2) NOT NULL DEFAULT 'es',
  sent_at TIMESTAMPTZ DEFAULT now(),
  delivery_status VARCHAR(20) DEFAULT 'pending',
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create index for faster queries on registration_id
CREATE INDEX IF NOT EXISTS idx_email_confirmations_registration_id 
ON email_confirmations(registration_id);

-- Create index for delivery status queries
CREATE INDEX IF NOT EXISTS idx_email_confirmations_delivery_status 
ON email_confirmations(delivery_status);

-- Enable RLS on email_confirmations table
ALTER TABLE email_confirmations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own email confirmations" ON email_confirmations;
DROP POLICY IF EXISTS "Admin users can view all email confirmations" ON email_confirmations;
DROP POLICY IF EXISTS "Service role can insert email confirmations" ON email_confirmations;
DROP POLICY IF EXISTS "Service role can update email confirmations" ON email_confirmations;

-- Policy: Users can view their own email confirmations
CREATE POLICY "Users can view own email confirmations"
  ON email_confirmations
  FOR SELECT
  TO authenticated
  USING (
    registration_id IN (
      SELECT id FROM event_registrations 
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Admin users can view all email confirmations
CREATE POLICY "Admin users can view all email confirmations"
  ON email_confirmations
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_admin = true
    )
  );

-- Policy: System can insert email confirmation records (for Edge Function)
CREATE POLICY "Service role can insert email confirmations"
  ON email_confirmations
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Policy: Service role can update email confirmations (for status updates)
CREATE POLICY "Service role can update email confirmations"
  ON email_confirmations
  FOR UPDATE
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Add helpful comment to the table
COMMENT ON TABLE email_confirmations IS 'Tracks event confirmation emails sent to users via Brevo SMTP';
COMMENT ON COLUMN email_confirmations.language IS 'Language of email template sent (en or es)';
COMMENT ON COLUMN email_confirmations.delivery_status IS 'Email delivery status: pending, sent, or failed';
