# Canonical PostgreSQL Functions & RPC Index

> Auto-generated from `supabase/migrations/*.sql` by `node scripts/generate-canonical-rpc-index.mjs`.
> Use this index to locate the **latest active definition** of any RPC or trigger function without grepping across all migrations.

- **Total migrations scanned:** 101
- **Active `public.*` functions:** 184
- **SECURITY DEFINER functions:** 136

## Most Frequently Redefined Functions (High-Churn Reference)

| Function | Redefinitions | Canonical (Latest) Migration | Security |
| :--- | ---: | :--- | :--- |
| `public.search_editions` | 27 | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.approve_pending_submission` | 16 | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.get_edition_full` | 15 | `supabase/migrations/20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | SECURITY DEFINER |
| `public.search_books` | 15 | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.list_people_directory` | 12 | `supabase/migrations/20261217010000_advanced_person_management_and_linking.sql` | SECURITY DEFINER |
| `public.search_duplicates` | 9 | `supabase/migrations/20261217030000_security_audit_hardening.sql` | SECURITY DEFINER |
| `public.search_productions` | 9 | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.get_my_library` | 7 | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.get_publisher_editions` | 7 | `supabase/migrations/20261215015000_fix_rls_visibility_and_unlimited_profiles.sql` | SECURITY DEFINER |
| `public.search_playwrights` | 7 | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.create_staged_play` | 6 | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.get_catalog_stats` | 6 | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | SECURITY DEFINER |
| `public.get_publishers_directory` | 6 | `supabase/migrations/20261214020000_seed_publishers_and_import_bidgol_mahi_elmi.sql` | SECURITY DEFINER |
| `public.create_unproduced_play` | 5 | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.report_edition_flag` | 5 | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.search_tags` | 5 | `supabase/migrations/20261217020000_taxonomy_standardization.sql` | SECURITY DEFINER |
| `public.search_translators` | 5 | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.submit_person_contact_request` | 5 | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.trg_normalize_works` | 5 | `supabase/migrations/20261213030000_enrich_missing_latin_and_known_names.sql` | INVOKER |
| `public.add_staged_production` | 4 | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.enforce_submission_rate_limit` | 4 | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.search_editions_for_linking` | 4 | `supabase/migrations/20261212000000_pillar1_security_hardening.sql` | SECURITY DEFINER |
| `public.search_editions_json` | 4 | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | SECURITY DEFINER |
| `public.search_publishers` | 4 | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.set_edition_lending_status` | 4 | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.trg_user_library_entries_reset_lending` | 4 | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.update_unproduced_play_by_owner` | 4 | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |

## Complete Active Function Directory

| Function | Definitions | First Defined | Canonical (Latest) Migration | Security |
| :--- | ---: | :--- | :--- | :--- |
| `public._admin_escape_like` | 1 | `20261218030000_admin_console_rpcs.sql` | `supabase/migrations/20261218030000_admin_console_rpcs.sql` | INVOKER |
| `public._approve_edition_field_edit` | 2 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261227020000_approve_cast_breakdown_suggestion.sql` | INVOKER |
| `public._approve_new_edition_submission` | 1 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | INVOKER |
| `public._enqueue_user_notification` | 2 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229020000_guard_notification_orphan_users.sql` | SECURITY DEFINER |
| `public._get_app_setting_bool` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public._get_app_setting_int` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public._notify_active_admins` | 1 | `20261230010000_site_feedback_and_feature_requests.sql` | `supabase/migrations/20261230010000_site_feedback_and_feature_requests.sql` | SECURITY DEFINER |
| `public._notify_active_moderators` | 2 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229020000_guard_notification_orphan_users.sql` | SECURITY DEFINER |
| `public._search_filter_editions` | 1 | `20261227050000_optimize_shared_search_rpc_filtering.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | INVOKER |
| `public._search_is_edition_visible` | 1 | `20261227040000_share_search_rpc_filtering.sql` | `supabase/migrations/20261227040000_share_search_rpc_filtering.sql` | INVOKER |
| `public._search_jsonb_text_array` | 1 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | INVOKER |
| `public._search_jsonb_uuid_array` | 1 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | INVOKER |
| `public._search_matches_cast_duration` | 1 | `20261227040000_share_search_rpc_filtering.sql` | `supabase/migrations/20261227040000_share_search_rpc_filtering.sql` | INVOKER |
| `public._search_matches_catalog_text` | 1 | `20261227040000_share_search_rpc_filtering.sql` | `supabase/migrations/20261227040000_share_search_rpc_filtering.sql` | INVOKER |
| `public._search_matches_production_text` | 1 | `20261227040000_share_search_rpc_filtering.sql` | `supabase/migrations/20261227040000_share_search_rpc_filtering.sql` | INVOKER |
| `public._search_matches_publisher_filters` | 1 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | INVOKER |
| `public._search_matches_text` | 2 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | INVOKER |
| `public._search_matches_text_array` | 2 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | INVOKER |
| `public._search_matches_work_filters` | 1 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | INVOKER |
| `public._search_normalize_publisher_keys` | 1 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | INVOKER |
| `public._search_normalize_text_array` | 1 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | INVOKER |
| `public._search_parse_common_filters` | 1 | `20261227040000_share_search_rpc_filtering.sql` | `supabase/migrations/20261227040000_share_search_rpc_filtering.sql` | INVOKER |
| `public._search_parse_term` | 1 | `20261227040000_share_search_rpc_filtering.sql` | `supabase/migrations/20261227040000_share_search_rpc_filtering.sql` | INVOKER |
| `public._trg_notify_new_user_signup` | 1 | `20270101010000_admin_signup_visibility_and_notifications.sql` | `supabase/migrations/20270101010000_admin_signup_visibility_and_notifications.sql` | SECURITY DEFINER |
| `public._trg_notify_site_feedback_insert` | 1 | `20261230010000_site_feedback_and_feature_requests.sql` | `supabase/migrations/20261230010000_site_feedback_and_feature_requests.sql` | SECURITY DEFINER |
| `public.add_staged_production` | 4 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.admin_delete_site_feedback` | 1 | `20261230010000_site_feedback_and_feature_requests.sql` | `supabase/migrations/20261230010000_site_feedback_and_feature_requests.sql` | SECURITY DEFINER |
| `public.admin_get_data_quality_summary` | 2 | `20261218030000_admin_console_rpcs.sql` | `supabase/migrations/20270101010000_admin_signup_visibility_and_notifications.sql` | SECURITY DEFINER |
| `public.admin_get_merge_record_details` | 1 | `20261218050000_admin_merge_fields_and_publishers.sql` | `supabase/migrations/20261218050000_admin_merge_fields_and_publishers.sql` | SECURITY DEFINER |
| `public.admin_get_settings` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.admin_get_user_growth_stats` | 1 | `20270101020000_admin_user_growth_stats_rpc.sql` | `supabase/migrations/20270101020000_admin_user_growth_stats_rpc.sql` | SECURITY DEFINER |
| `public.admin_list_audit_log` | 1 | `20261218030000_admin_console_rpcs.sql` | `supabase/migrations/20261218030000_admin_console_rpcs.sql` | SECURITY DEFINER |
| `public.admin_list_operations_health` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.admin_list_site_feedback` | 1 | `20261230010000_site_feedback_and_feature_requests.sql` | `supabase/migrations/20261230010000_site_feedback_and_feature_requests.sql` | SECURITY DEFINER |
| `public.admin_list_users` | 3 | `20261218030000_admin_console_rpcs.sql` | `supabase/migrations/20270101010000_admin_signup_visibility_and_notifications.sql` | SECURITY DEFINER |
| `public.admin_merge_books` | 2 | `20261218040000_admin_merge_tools.sql` | `supabase/migrations/20261218050000_admin_merge_fields_and_publishers.sql` | SECURITY DEFINER |
| `public.admin_merge_editions` | 2 | `20261218040000_admin_merge_tools.sql` | `supabase/migrations/20261218050000_admin_merge_fields_and_publishers.sql` | SECURITY DEFINER |
| `public.admin_merge_person` | 1 | `20261218040000_admin_merge_tools.sql` | `supabase/migrations/20261218040000_admin_merge_tools.sql` | SECURITY DEFINER |
| `public.admin_merge_publishers` | 1 | `20261218050000_admin_merge_fields_and_publishers.sql` | `supabase/migrations/20261218050000_admin_merge_fields_and_publishers.sql` | SECURITY DEFINER |
| `public.admin_restore_auto_hidden_edition` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.admin_retry_contact_notification` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.admin_search_merge_candidates` | 2 | `20261218040000_admin_merge_tools.sql` | `supabase/migrations/20261218050000_admin_merge_fields_and_publishers.sql` | SECURITY DEFINER |
| `public.admin_set_user_role` | 1 | `20261218030000_admin_console_rpcs.sql` | `supabase/migrations/20261218030000_admin_console_rpcs.sql` | SECURITY DEFINER |
| `public.admin_set_user_suspension` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.admin_update_setting` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.admin_update_site_feedback` | 1 | `20261230010000_site_feedback_and_feature_requests.sql` | `supabase/migrations/20261230010000_site_feedback_and_feature_requests.sql` | SECURITY DEFINER |
| `public.approve_pending_submission` | 16 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.block_suspended_writes` | 1 | `20261224010000_suspension_enforcement_and_privacy_hardening.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.canonicalize_publisher_name` | 2 | `20261209020000_canonicalize_publishers.sql` | `supabase/migrations/20261214020000_seed_publishers_and_import_bidgol_mahi_elmi.sql` | SECURITY DEFINER |
| `public.check_contact_notify_throttle` | 1 | `20261217050000_privilege_and_relay_hardening.sql` | `supabase/migrations/20261217050000_privilege_and_relay_hardening.sql` | SECURITY DEFINER |
| `public.check_guest_intake_throttle` | 1 | `20261226010000_guest_intake_per_ip_rate_limiting.sql` | `supabase/migrations/20261226010000_guest_intake_per_ip_rate_limiting.sql` | SECURITY DEFINER |
| `public.create_collection_book` | 3 | `20261211030000_book_editing_collections_and_play_extraction.sql` | `supabase/migrations/20261212010000_pillar2_bugs_and_transactional_rpcs.sql` | SECURITY DEFINER |
| `public.create_edition_direct` | 3 | `20261212010000_pillar2_bugs_and_transactional_rpcs.sql` | `supabase/migrations/20261215040000_relay_translation_language.sql` | SECURITY DEFINER |
| `public.create_personal_tag` | 1 | `20261216050000_personal_library_books_categories_and_tags.sql` | `supabase/migrations/20261216050000_personal_library_books_categories_and_tags.sql` | SECURITY DEFINER |
| `public.create_staged_play` | 6 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.create_unproduced_play` | 5 | `20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.delete_my_person_claim` | 1 | `20261216030000_delete_person_claim_and_paginated_people_directory.sql` | `supabase/migrations/20261216030000_delete_person_claim_and_paginated_people_directory.sql` | SECURITY DEFINER |
| `public.delete_notification` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.delete_personal_tag` | 1 | `20261216050000_personal_library_books_categories_and_tags.sql` | `supabase/migrations/20261216050000_personal_library_books_categories_and_tags.sql` | SECURITY DEFINER |
| `public.delete_production_direct` | 1 | `20261214010000_edit_and_delete_productions.sql` | `supabase/migrations/20261214010000_edit_and_delete_productions.sql` | SECURITY DEFINER |
| `public.delete_reading_goal` | 1 | `20261216040000_library_reading_dates_goals_and_reports.sql` | `supabase/migrations/20261216040000_library_reading_dates_goals_and_reports.sql` | SECURITY DEFINER |
| `public.delete_taxonomy_tag` | 1 | `20261217020000_taxonomy_standardization.sql` | `supabase/migrations/20261217020000_taxonomy_standardization.sql` | SECURITY DEFINER |
| `public.enforce_submission_rate_limit` | 4 | `20261212000000_pillar1_security_hardening.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.escape_like_pattern` | 1 | `20261212000000_pillar1_security_hardening.sql` | `supabase/migrations/20261212000000_pillar1_security_hardening.sql` | INVOKER |
| `public.extract_plays_from_book` | 3 | `20261211030000_book_editing_collections_and_play_extraction.sql` | `supabase/migrations/20261212010000_pillar2_bugs_and_transactional_rpcs.sql` | SECURITY DEFINER |
| `public.get_account_overview` | 3 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216050000_personal_library_books_categories_and_tags.sql` | SECURITY DEFINER |
| `public.get_book_detail` | 3 | `20261207000000_books_and_page_count_separation.sql` | `supabase/migrations/20261212010000_pillar2_bugs_and_transactional_rpcs.sql` | SECURITY DEFINER |
| `public.get_catalog_stats` | 6 | `20261208010000_catalog_stats_and_seed_bios.sql` | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | SECURITY DEFINER |
| `public.get_curated_list_detail` | 1 | `20261218020000_curated_lists.sql` | `supabase/migrations/20261218020000_curated_lists.sql` | SECURITY DEFINER |
| `public.get_edition_contact_status` | 1 | `20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | `supabase/migrations/20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | SECURITY DEFINER |
| `public.get_edition_full` | 15 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | SECURITY DEFINER |
| `public.get_edition_holders` | 2 | `20261221010000_lending_and_ownership_tracking.sql` | `supabase/migrations/20261226020000_lending_privacy_and_popularity_hardening.sql` | SECURITY DEFINER |
| `public.get_flagged_editions` | 2 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | SECURITY DEFINER |
| `public.get_my_contact_requests` | 1 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216000000_user_account_hub.sql` | SECURITY DEFINER |
| `public.get_my_contributions` | 2 | `20261214040000_phase2_owner_edit_book_suggest_and_contributions.sql` | `supabase/migrations/20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | SECURITY DEFINER |
| `public.get_my_edit_history` | 1 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216000000_user_account_hub.sql` | SECURITY DEFINER |
| `public.get_my_library` | 7 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.get_my_notifications` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.get_notification_preferences` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.get_person_claims_for_moderation` | 1 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216000000_user_account_hub.sql` | SECURITY DEFINER |
| `public.get_person_contact_status` | 2 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216010000_unified_person_profiles.sql` | SECURITY DEFINER |
| `public.get_person_unified_profile` | 3 | `20261216010000_unified_person_profiles.sql` | `supabase/migrations/20261217010000_advanced_person_management_and_linking.sql` | SECURITY DEFINER |
| `public.get_public_app_settings` | 1 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.get_public_reading_profile` | 1 | `20261216040000_library_reading_dates_goals_and_reports.sql` | `supabase/migrations/20261216040000_library_reading_dates_goals_and_reports.sql` | SECURITY DEFINER |
| `public.get_publisher_editions` | 7 | `20261208000000_audit_fixes_links_title_bios_publishers.sql` | `supabase/migrations/20261215015000_fix_rls_visibility_and_unlimited_profiles.sql` | SECURITY DEFINER |
| `public.get_publishers_directory` | 6 | `20261208000000_audit_fixes_links_title_bios_publishers.sql` | `supabase/migrations/20261214020000_seed_publishers_and_import_bidgol_mahi_elmi.sql` | SECURITY DEFINER |
| `public.get_user_role` | 3 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.get_work_editions_for_comparison` | 3 | `20261215015000_fix_rls_visibility_and_unlimited_profiles.sql` | `supabase/migrations/20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | SECURITY DEFINER |
| `public.guard_shared_work_year` | 1 | `20261222010000_audit_security_and_relay_hardening.sql` | `supabase/migrations/20261222010000_audit_security_and_relay_hardening.sql` | SECURITY DEFINER |
| `public.guard_translated_from_language` | 1 | `20261228010000_guard_relay_translation_language.sql` | `supabase/migrations/20261228010000_guard_relay_translation_language.sql` | INVOKER |
| `public.guard_work_source_language_against_relay` | 1 | `20261228010000_guard_relay_translation_language.sql` | `supabase/migrations/20261228010000_guard_relay_translation_language.sql` | INVOKER |
| `public.handle_new_user` | 3 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261226060000_fail_closed_invites_column_grants_and_rls_initplan.sql` | SECURITY DEFINER |
| `public.immutable_array_to_string` | 1 | `20260822194312_remote_schema.sql` | `supabase/migrations/20260822194312_remote_schema.sql` | INVOKER |
| `public.is_edition_publicly_visible` | 3 | `20261215015000_fix_rls_visibility_and_unlimited_profiles.sql` | `supabase/migrations/20261217030000_security_audit_hardening.sql` | SECURITY DEFINER |
| `public.is_email_confirmed` | 1 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261212030000_sprint3_phase2_productions_and_trust.sql` | SECURITY DEFINER |
| `public.is_user_suspended` | 2 | `20261223020000_admin_controls_and_settings.sql` | `supabase/migrations/20261224020000_scope_is_user_suspended_privacy.sql` | SECURITY DEFINER |
| `public.is_work_publicly_visible` | 3 | `20261215015000_fix_rls_visibility_and_unlimited_profiles.sql` | `supabase/migrations/20261217030000_security_audit_hardening.sql` | SECURITY DEFINER |
| `public.link_existing_edition_to_person` | 1 | `20261217010000_advanced_person_management_and_linking.sql` | `supabase/migrations/20261217010000_advanced_person_management_and_linking.sql` | SECURITY DEFINER |
| `public.list_approved_taxonomy_tags` | 1 | `20261217020000_taxonomy_standardization.sql` | `supabase/migrations/20261217020000_taxonomy_standardization.sql` | SECURITY DEFINER |
| `public.list_curated_lists` | 1 | `20261218020000_curated_lists.sql` | `supabase/migrations/20261218020000_curated_lists.sql` | SECURITY DEFINER |
| `public.list_people_directory` | 12 | `20261205120000_sprint2_discovery_filters_and_people.sql` | `supabase/migrations/20261217010000_advanced_person_management_and_linking.sql` | SECURITY DEFINER |
| `public.list_taxonomy_for_moderation` | 1 | `20261217020000_taxonomy_standardization.sql` | `supabase/migrations/20261217020000_taxonomy_standardization.sql` | SECURITY DEFINER |
| `public.lookup_person_latin_name` | 2 | `20261213010000_auto_link_person_latin_names.sql` | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.mark_all_notifications_read` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.mark_notification_read` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.merge_taxonomy_tags` | 1 | `20261217020000_taxonomy_standardization.sql` | `supabase/migrations/20261217020000_taxonomy_standardization.sql` | SECURITY DEFINER |
| `public.moderate_flagged_edition` | 1 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261212030000_sprint3_phase2_productions_and_trust.sql` | SECURITY DEFINER |
| `public.normalize_farsi_array_compact_key` | 1 | `20261227050000_optimize_shared_search_rpc_filtering.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | INVOKER |
| `public.normalize_farsi_array_search_key` | 1 | `20261227050000_optimize_shared_search_rpc_filtering.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | INVOKER |
| `public.normalize_farsi_compact_key` | 1 | `20261213040000_fix_collections_and_fuzzy_search.sql` | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | INVOKER |
| `public.normalize_farsi_search_key` | 2 | `20261209040000_farsi_search_key_and_fuzzy_suggestions.sql` | `supabase/migrations/20261223030000_persian_orthography_search_parity.sql` | INVOKER |
| `public.normalize_farsi_text` | 2 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261205140000_work_title_en_and_playwright_latin.sql` | INVOKER |
| `public.normalize_latin_array_key` | 1 | `20261227050000_optimize_shared_search_rpc_filtering.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | INVOKER |
| `public.normalize_production_fields` | 2 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261213020000_production_cast_and_crew.sql` | INVOKER |
| `public.normalize_publisher_key` | 2 | `20261209020000_canonicalize_publishers.sql` | `supabase/migrations/20261214020000_seed_publishers_and_import_bidgol_mahi_elmi.sql` | INVOKER |
| `public.record_edition_interaction` | 3 | `20261216020000_representative_edition_popularity.sql` | `supabase/migrations/20261226020000_lending_privacy_and_popularity_hardening.sql` | SECURITY DEFINER |
| `public.reject_pending_submission` | 2 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261217030000_security_audit_hardening.sql` | SECURITY DEFINER |
| `public.rename_or_merge_person` | 1 | `20261217010000_advanced_person_management_and_linking.sql` | `supabase/migrations/20261217010000_advanced_person_management_and_linking.sql` | SECURITY DEFINER |
| `public.report_edition_flag` | 5 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.resolve_person_latin_names` | 1 | `20261213010000_auto_link_person_latin_names.sql` | `supabase/migrations/20261213010000_auto_link_person_latin_names.sql` | SECURITY DEFINER |
| `public.resolve_year_calendar` | 1 | `20261218010000_canonical_dates_sync.sql` | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | INVOKER |
| `public.respond_person_contact_request` | 1 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216000000_user_account_hub.sql` | SECURITY DEFINER |
| `public.review_person_claim` | 2 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216010000_unified_person_profiles.sql` | SECURITY DEFINER |
| `public.sanitize_production_crew` | 1 | `20261213020000_production_cast_and_crew.sql` | `supabase/migrations/20261213020000_production_cast_and_crew.sql` | INVOKER |
| `public.search_books` | 15 | `20261207000000_books_and_page_count_separation.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.search_books_json` | 3 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | SECURITY DEFINER |
| `public.search_duplicates` | 9 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261217030000_security_audit_hardening.sql` | SECURITY DEFINER |
| `public.search_editions` | 27 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.search_editions_for_linking` | 4 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261212000000_pillar1_security_hardening.sql` | SECURITY DEFINER |
| `public.search_editions_json` | 4 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | SECURITY DEFINER |
| `public.search_playwrights` | 7 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.search_productions` | 9 | `20261212030000_sprint3_phase2_productions_and_trust.sql` | `supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql` | SECURITY DEFINER |
| `public.search_productions_json` | 3 | `20261226030000_refactor_search_and_moderation_rpcs.sql` | `supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql` | SECURITY DEFINER |
| `public.search_publishers` | 4 | `20261209020000_canonicalize_publishers.sql` | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.search_tags` | 5 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261217020000_taxonomy_standardization.sql` | SECURITY DEFINER |
| `public.search_translators` | 5 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.set_edition_lending_status` | 4 | `20261221010000_lending_and_ownership_tracking.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.submit_borrow_request` | 2 | `20261221010000_lending_and_ownership_tracking.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.submit_person_claim` | 3 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.submit_person_contact_request` | 5 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261223020000_admin_controls_and_settings.sql` | SECURITY DEFINER |
| `public.submit_person_profile_suggestion` | 2 | `20261217010000_advanced_person_management_and_linking.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.submit_site_feedback` | 1 | `20261230010000_site_feedback_and_feature_requests.sql` | `supabase/migrations/20261230010000_site_feedback_and_feature_requests.sql` | SECURITY DEFINER |
| `public.suggest_search_terms` | 2 | `20261209040000_farsi_search_key_and_fuzzy_suggestions.sql` | `supabase/migrations/20261213040000_fix_collections_and_fuzzy_search.sql` | SECURITY DEFINER |
| `public.sync_books_canonical_dates` | 1 | `20261218010000_canonical_dates_sync.sql` | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | INVOKER |
| `public.sync_farsi_editions_canonical_dates` | 1 | `20261218010000_canonical_dates_sync.sql` | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | INVOKER |
| `public.sync_lending_due_notifications` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.sync_productions_canonical_dates` | 1 | `20261218010000_canonical_dates_sync.sql` | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | INVOKER |
| `public.sync_works_canonical_dates` | 1 | `20261218010000_canonical_dates_sync.sql` | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | INVOKER |
| `public.to_canonical_year_ce` | 1 | `20261218010000_canonical_dates_sync.sql` | `supabase/migrations/20261218010000_canonical_dates_sync.sql` | INVOKER |
| `public.touch_curated_lists_updated_at` | 1 | `20261218020000_curated_lists.sql` | `supabase/migrations/20261218020000_curated_lists.sql` | INVOKER |
| `public.trg_auto_fill_translator_latin` | 2 | `20261213010000_auto_link_person_latin_names.sql` | `supabase/migrations/20261213030000_enrich_missing_latin_and_known_names.sql` | INVOKER |
| `public.trg_cleanup_orphan_book` | 1 | `20261207030000_audit_fixes_books_sync_security.sql` | `supabase/migrations/20261207030000_audit_fixes_books_sync_security.sql` | SECURITY DEFINER |
| `public.trg_enrichment_manual_reviews_append_only` | 1 | `20261226050000_enrichment_review_audit_log.sql` | `supabase/migrations/20261226050000_enrichment_review_audit_log.sql` | INVOKER |
| `public.trg_enrichment_manual_reviews_stamp_actor` | 1 | `20261226050000_enrichment_review_audit_log.sql` | `supabase/migrations/20261226050000_enrichment_review_audit_log.sql` | INVOKER |
| `public.trg_normalize_books` | 2 | `20261207000000_books_and_page_count_separation.sql` | `supabase/migrations/20261209020000_canonicalize_publishers.sql` | INVOKER |
| `public.trg_normalize_farsi_editions` | 3 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261209020000_canonicalize_publishers.sql` | INVOKER |
| `public.trg_normalize_publisher_profiles` | 1 | `20261209020000_canonicalize_publishers.sql` | `supabase/migrations/20261209020000_canonicalize_publishers.sql` | INVOKER |
| `public.trg_normalize_taxonomy` | 1 | `20260822194312_remote_schema.sql` | `supabase/migrations/20260822194312_remote_schema.sql` | INVOKER |
| `public.trg_normalize_works` | 5 | `20260822194312_remote_schema.sql` | `supabase/migrations/20261213030000_enrich_missing_latin_and_known_names.sql` | INVOKER |
| `public.trg_notify_contact_request` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.trg_notify_edition_auto_hidden` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.trg_notify_pending_submission` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.trg_notify_person_claim` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.trg_sync_edition_book` | 3 | `20261207030000_audit_fixes_books_sync_security.sql` | `supabase/migrations/20261207050000_audit_polish_position_in_book.sql` | SECURITY DEFINER |
| `public.trg_sync_edition_original_year_to_work` | 3 | `20261207060000_works_written_year.sql` | `supabase/migrations/20261214110000_enrich_canonical_plays_performance_metadata.sql` | SECURITY DEFINER |
| `public.trg_sync_edition_original_year_to_work_after` | 1 | `20261214110000_enrich_canonical_plays_performance_metadata.sql` | `supabase/migrations/20261214110000_enrich_canonical_plays_performance_metadata.sql` | SECURITY DEFINER |
| `public.trg_sync_person_profile_latin_name` | 1 | `20261213010000_auto_link_person_latin_names.sql` | `supabase/migrations/20261213010000_auto_link_person_latin_names.sql` | SECURITY DEFINER |
| `public.trg_sync_work_written_year_to_editions` | 3 | `20261207060000_works_written_year.sql` | `supabase/migrations/20261214110000_enrich_canonical_plays_performance_metadata.sql` | SECURITY DEFINER |
| `public.trg_user_library_entries_reset_lending` | 4 | `20261221010000_lending_and_ownership_tracking.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.update_book_details` | 2 | `20261211030000_book_editing_collections_and_play_extraction.sql` | `supabase/migrations/20261211030500_fix_publication_status_text_in_book_rpcs.sql` | SECURITY DEFINER |
| `public.update_edition_direct` | 3 | `20261212010000_pillar2_bugs_and_transactional_rpcs.sql` | `supabase/migrations/20261215040000_relay_translation_language.sql` | SECURITY DEFINER |
| `public.update_notification_preferences` | 1 | `20261229010000_user_notifications_system.sql` | `supabase/migrations/20261229010000_user_notifications_system.sql` | SECURITY DEFINER |
| `public.update_personal_tag` | 1 | `20261216050000_personal_library_books_categories_and_tags.sql` | `supabase/migrations/20261216050000_personal_library_books_categories_and_tags.sql` | SECURITY DEFINER |
| `public.update_production_direct` | 2 | `20261214010000_edit_and_delete_productions.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.update_staged_play_by_owner` | 3 | `20261214040000_phase2_owner_edit_book_suggest_and_contributions.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.update_unproduced_play_by_owner` | 4 | `20261216060000_phase3_unproduced_scripts_and_contact_relay.sql` | `supabase/migrations/20261224010000_suspension_enforcement_and_privacy_hardening.sql` | SECURITY DEFINER |
| `public.update_updated_at` | 1 | `20260822194312_remote_schema.sql` | `supabase/migrations/20260822194312_remote_schema.sql` | INVOKER |
| `public.upsert_book_library_entry` | 1 | `20261216050000_personal_library_books_categories_and_tags.sql` | `supabase/migrations/20261216050000_personal_library_books_categories_and_tags.sql` | SECURITY DEFINER |
| `public.upsert_library_entry` | 3 | `20261216000000_user_account_hub.sql` | `supabase/migrations/20261216050000_personal_library_books_categories_and_tags.sql` | SECURITY DEFINER |
| `public.upsert_person_profile_unified` | 2 | `20261216010000_unified_person_profiles.sql` | `supabase/migrations/20261217010000_advanced_person_management_and_linking.sql` | SECURITY DEFINER |
| `public.upsert_reading_goal` | 1 | `20261216040000_library_reading_dates_goals_and_reports.sql` | `supabase/migrations/20261216040000_library_reading_dates_goals_and_reports.sql` | SECURITY DEFINER |
| `public.upsert_taxonomy_tag` | 1 | `20261217020000_taxonomy_standardization.sql` | `supabase/migrations/20261217020000_taxonomy_standardization.sql` | SECURITY DEFINER |
| `public.validate_translator_requirement` | 1 | `20260822194312_remote_schema.sql` | `supabase/migrations/20260822194312_remote_schema.sql` | INVOKER |
| `public.zzz_trg_ensure_edition_book` | 2 | `20261207030000_audit_fixes_books_sync_security.sql` | `supabase/migrations/20261207040000_audit2_followups.sql` | SECURITY DEFINER |
