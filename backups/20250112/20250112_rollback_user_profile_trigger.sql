/*
  # Rollback Script: Remove User Profile Trigger

  ## Purpose
  This script completely removes the automatic user profile creation trigger
  and reverts the system to its previous state where profiles are created
  by the application during signup.

  ## What This Script Does
  1. Drops the database trigger on auth.users
  2. Drops the trigger function handle_new_user()
  3. Verifies removal of both components

  ## When to Use This Rollback
  Use this script if:
  - The trigger is causing errors during user registration
  - You need to revert to client-side profile creation
  - There are issues with metadata extraction or default values
  - You need to troubleshoot the registration flow

  ## After Running This Rollback
  1. Restore the original supabase.ts file from:
     /backups/20250112/supabase.ts.backup
  2. Restore the original RegisterModal.tsx file from:
     /backups/20250112/RegisterModal.tsx.backup
  3. Redeploy the application with original code
  4. Test registration flow to ensure it works as before

  ## Important Notes
  - This rollback is safe to run at any time
  - Existing user profiles will NOT be affected
  - Only removes the automatic profile creation mechanism
  - Application code must be updated to create profiles manually again

  ## Version Information
  - Rollback Date: 2025-01-12
  - Reverts Migration: 20250112_add_user_profile_trigger.sql
*/

-- ============================================================================
-- DROP TRIGGER
-- ============================================================================

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- ============================================================================
-- DROP FUNCTION
-- ============================================================================

DROP FUNCTION IF EXISTS public.handle_new_user();

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Verify trigger was removed
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'on_auth_user_created'
  ) THEN
    RAISE EXCEPTION 'Trigger on_auth_user_created still exists - rollback failed';
  END IF;

  RAISE NOTICE 'Trigger successfully removed';
END $$;

-- Verify function was removed
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user'
    AND pronamespace = 'public'::regnamespace
  ) THEN
    RAISE EXCEPTION 'Function handle_new_user still exists - rollback failed';
  END IF;

  RAISE NOTICE 'Function successfully removed';
END $$;

/*
  ============================================================================
  ROLLBACK COMPLETE
  ============================================================================

  Summary:
  ✓ Removed on_auth_user_created trigger
  ✓ Removed handle_new_user() function
  ✓ Verified complete removal

  System Status:
  - Database is now in pre-trigger state
  - Manual profile creation is required during signup
  - Application code needs to be restored to original version

  Next Steps:
  1. Restore application files from backups:
     - cp backups/20250112/supabase.ts.backup src/lib/supabase.ts
     - cp backups/20250112/RegisterModal.tsx.backup src/components/RegisterModal.tsx

  2. Redeploy application

  3. Test registration flow

  4. If using email verification, you may need to disable it or find
     an alternative solution to the RLS policy issue

  For Support:
  - Check migration logs for error details
  - Review backup files before restoration
  - Document any issues encountered for future reference
*/
