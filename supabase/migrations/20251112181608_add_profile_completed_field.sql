/*
  # Add profile_completed field to user_profiles table

  1. Changes
    - Add `profile_completed` boolean field to `user_profiles` table
    - Set default value to `false` for new records
    - Set existing records to `true` (assuming they are already complete)

  2. Notes
    - This field tracks whether users have completed their full profile after email verification
    - Used to trigger profile completion modal on first login
*/

-- Add profile_completed field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'profile_completed'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN profile_completed boolean DEFAULT false;
  END IF;
END $$;

-- Set existing user profiles to completed (backward compatibility)
UPDATE user_profiles 
SET profile_completed = true 
WHERE profile_completed IS NULL OR profile_completed = false;