# Migration Log

## Migration: Add User Profile Trigger (2025-01-12)

### Issue
When email verification is enabled in Supabase, new user registrations fail with:
```
Error: new row violates row-level security policy for table "user_profiles"
POST /rest/v1/user_profiles 401 (Unauthorized)
```

### Root Cause
- When email verification is enabled, `auth.signUp()` creates a user but does not authenticate them
- The application tried to insert into `user_profiles` immediately after signup
- RLS policy requires `auth.uid() = id` for INSERT, but `auth.uid()` returns NULL for unverified users
- Result: 401 Unauthorized error

### Solution Implemented
Database Trigger Approach - Automatic profile creation at database level

#### Changes Made

1. **Database Migration** (`supabase/migrations/20250112_add_user_profile_trigger.sql`)
   - Created `handle_new_user()` function with SECURITY DEFINER
   - Function extracts user metadata from `auth.users.raw_user_meta_data`
   - Automatically creates profile record in `user_profiles` table
   - Handles duplicate username conflicts by appending random suffix
   - Includes error handling to prevent user creation failures

2. **Application Code** (`src/lib/supabase.ts`)
   - Updated `signUp()` function to pass user data as metadata
   - Removed client-side profile insertion code
   - Added version comments for future reference
   - Metadata includes both camelCase and snake_case keys for compatibility

3. **UI Updates** (`src/components/RegisterModal.tsx`)
   - Updated success message to emphasize email verification requirement
   - Message now reads: "Please check your email to verify your account before logging in"

4. **Backup Files Created**
   - `/backups/20250112/supabase.ts.backup`
   - `/backups/20250112/RegisterModal.tsx.backup`
   - `/backups/20250112/20250112_rollback_user_profile_trigger.sql`

### Benefits
- Eliminates RLS policy conflicts completely
- Works seamlessly with email verification enabled/disabled
- Maintains security by keeping RLS enabled
- Automatic profile creation without client intervention
- Reduces client-side complexity and error handling
- Database-level reliability and consistency

### Testing Results
- ✅ Migration applied successfully
- ✅ Trigger created and enabled (`on_auth_user_created`)
- ✅ Function created successfully (`handle_new_user`)
- ✅ Application builds without errors
- ✅ All files backed up for rollback capability

### Rollback Procedure
If issues occur:

1. Run the rollback SQL script:
   ```bash
   # Apply rollback migration in Supabase SQL Editor
   /backups/20250112/20250112_rollback_user_profile_trigger.sql
   ```

2. Restore application files:
   ```bash
   cp backups/20250112/supabase.ts.backup src/lib/supabase.ts
   cp backups/20250112/RegisterModal.tsx.backup src/components/RegisterModal.tsx
   ```

3. Rebuild and redeploy:
   ```bash
   npm run build
   ```

### Monitoring Recommendations
- Monitor registration success/failure rates for next 24-48 hours
- Check for any trigger-related errors in Supabase logs
- Verify user profiles are being created correctly
- Test with various user data inputs to ensure robustness
- Watch for duplicate username conflicts and their resolution

### Files Modified
- ✅ `/src/lib/supabase.ts` (backed up)
- ✅ `/src/components/RegisterModal.tsx` (backed up)
- ✅ `/supabase/migrations/20250112_add_user_profile_trigger.sql` (new)
- ✅ `/backups/20250112/20250112_rollback_user_profile_trigger.sql` (new)

### Database Objects Created
- Function: `public.handle_new_user()`
- Trigger: `on_auth_user_created` on `auth.users`

### Next Steps
1. Test user registration in production with email verification enabled
2. Verify email confirmation flow works correctly
3. Confirm user can login after email verification
4. Monitor for any edge cases or errors
5. Document any additional issues found

### Notes
- Trigger uses SECURITY DEFINER to bypass RLS policies safely
- Metadata extraction supports both camelCase and snake_case keys
- Duplicate username conflicts handled with random suffix generation
- Error handling prevents user creation failures due to profile issues
- Old code preserved in backup files for reference and rollback
