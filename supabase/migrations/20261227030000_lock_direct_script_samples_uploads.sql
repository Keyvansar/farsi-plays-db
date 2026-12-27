-- Migration: 20261227030000_lock_direct_script_samples_uploads.sql
-- Closes the direct client Storage INSERT/UPDATE bypass on the private
-- `script-samples` bucket so every script sample upload MUST flow through the
-- authenticated `upload-script-sample` Edge Function (which enforces confirmed
-- email / staff role, suspension check, 5 MB streaming cap, and server-side
-- PDF header + trailer verification before writing via service_role).
--
-- Deployment order: deploy `upload-script-sample` Edge Function BEFORE (or
-- alongside) pushing this migration so authenticated uploads continue without
-- interruption.
--
-- Owner & moderator SELECT and DELETE policies remain active so owners can
-- inspect/remove their own uploaded samples and moderators can clean up drafts.

DROP POLICY IF EXISTS "Confirmed users upload own script samples" ON storage.objects;
DROP POLICY IF EXISTS "Owners and moderators update script samples" ON storage.objects;
