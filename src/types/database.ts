/**
 * Typed PostgreSQL / PostgREST schema for the Supabase client.
 *
 * Regenerate from a running local Supabase stack with:
 *   npm run db:types
 *
 * Kept in sync with `supabase/migrations/*.sql` so `.from(...)` and `.rpc(...)`
 * calls catch table, column, and RPC signature drift at compile time.
 */

import type {
  BookPlaySummary,
  EditionTag,
  ExternalReference,
  FlaggedEditionItem,
  PersonSocialLink,
  Production,
} from './index';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/** Accepts both strict JSON values and structured domain records/arrays serialized as jsonb. */
export type JsonInput = Json | object | readonly object[];

export type RpcMutationResult = {
  success?: boolean;
  error?: string;
  play_count?: number;
  edition_id?: string;
  book_id?: string;
  [key: string]: unknown;
};

export type SearchEditionRpcRow = {
  edition_id: string;
  title_fa: string;
  publisher: string | null;
  publication_status: string;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar: 'solar' | 'gregorian' | null;
  page_count: number | null;
  page_range: string | null;
  position_in_book: number | null;
  isbn: string | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  is_in_collection: boolean;
  collection_title: string | null;
  translator_fa: string[] | null;
  translator_latin: string[] | null;
  translated_from_language: string | null;
  is_verified: boolean;
  is_auto_hidden: boolean;
  flag_count: number;
  script_sample_path: string | null;
  script_sample_page_count: number | null;
  script_sample_note: string | null;
  allow_contact_requests: boolean;
  book_id: string | null;
  book_title_fa: string | null;
  book_total_page_count: number | null;
  book_is_collection: boolean;
  book_play_count: number;
  work_id: string;
  work_playwright_fa: string[] | null;
  work_playwright_latin: string[] | null;
  work_original_title: string | null;
  work_title_en: string | null;
  work_source_language: string;
  work_alternative_titles: string[] | null;
  work_edition_count: number;
  matched_edition_count: number;
  edition_tags: EditionTag[] | null;
  external_references: ExternalReference[] | null;
  productions: Production[] | null;
  created_at?: string | null;
  total_count: number;
};

export type SearchBooksRpcRow = {
  book_id: string;
  title_fa: string;
  publisher: string | null;
  isbn: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  total_page_count: number | null;
  is_collection: boolean;
  publication_status: string;
  play_count: number;
  playwrights_fa: string[] | null;
  translators_fa: string[] | null;
  plays: BookPlaySummary[] | null;
  created_at?: string | null;
  total_count: number;
};

export type SearchProductionRpcRow = {
  edition_id: string;
  work_id: string;
  title_fa: string;
  original_title: string | null;
  title_en: string | null;
  source_language: string;
  playwright_fa: string[] | null;
  playwright_latin: string[] | null;
  translator_fa: string[] | null;
  translator_latin: string[] | null;
  translated_from_language: string | null;
  publication_status: string;
  original_year: number | null;
  original_year_calendar: 'solar' | 'gregorian' | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  is_verified: boolean;
  is_auto_hidden: boolean;
  flag_count: number;
  can_edit_play: boolean;
  premiere_year_solar: number | null;
  production_count: number;
  productions: Production[] | null;
  edition_tags: EditionTag[] | null;
  total_count: number;
};

export type GetBookDetailRpcRow = {
  book_id: string;
  title_fa: string;
  publisher: string | null;
  isbn: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  total_page_count: number | null;
  is_collection: boolean;
  publication_status: string;
  plays: BookPlaySummary[] | null;
  external_references: ExternalReference[] | null;
  created_at?: string | null;
};

export type GetEditionFullRpcRow = {
  edition_id: string;
  title_fa: string;
  publisher: string | null;
  publication_status: string;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar: 'solar' | 'gregorian' | null;
  page_count: number | null;
  page_range: string | null;
  position_in_book: number | null;
  isbn: string | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  is_in_collection: boolean;
  collection_title: string | null;
  translator_fa: string[] | null;
  translator_latin: string[] | null;
  translated_from_language: string | null;
  is_verified: boolean;
  is_auto_hidden: boolean;
  flag_count: number;
  can_edit_play: boolean;
  script_sample_path: string | null;
  script_sample_page_count: number | null;
  script_sample_note: string | null;
  allow_contact_requests: boolean;
  book_id: string | null;
  book_title_fa: string | null;
  book_total_page_count: number | null;
  book_is_collection: boolean;
  book_play_count: number;
  work_id: string;
  work_playwright_fa: string[] | null;
  work_playwright_latin: string[] | null;
  work_original_title: string | null;
  work_title_en: string | null;
  work_source_language: string;
  work_alternative_titles: string[] | null;
  work_edition_count: number;
  edition_tags: EditionTag[] | null;
  external_references: ExternalReference[] | null;
  productions: Production[] | null;
  created_at?: string | null;
};

export type GetPublisherEditionRpcRow = {
  id: string;
  work_id: string;
  title_fa: string;
  publisher: string | null;
  publication_status: string;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar: 'solar' | 'gregorian' | null;
  page_count: number | null;
  page_range: string | null;
  position_in_book: number | null;
  isbn: string | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  is_in_collection: boolean;
  collection_title: string | null;
  translator_fa: string[] | null;
  translator_latin: string[] | null;
  translated_from_language?: string | null;
  is_verified: boolean;
  flag_count: number;
  created_at: string | null;
  book_id: string | null;
  book_title_fa: string | null;
  book_total_page_count: number | null;
  book_is_collection: boolean;
  book_play_count: number;
  work_original_title: string | null;
  work_title_en: string | null;
  work_playwright_fa: string[] | null;
  work_playwright_latin: string[] | null;
  work_source_language: string;
  work_alternative_titles: string[] | null;
  work_edition_count: number;
  edition_tags: EditionTag[] | null;
  external_references: ExternalReference[] | null;
  productions: Production[] | null;
  total_count: number;
};

export type GetWorkComparisonRpcRow = {
  id: string;
  work_id: string;
  title_fa: string;
  translator_fa: string[] | null;
  translator_latin: string[] | null;
  translated_from_language: string | null;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  publication_status: string;
  page_count: number | null;
  page_range: string | null;
  isbn: string | null;
  is_in_collection: boolean;
  collection_title: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  synopsis: string | null;
  is_verified: boolean;
  book_id: string | null;
  book_title_fa: string | null;
  book_total_page_count: number | null;
  edition_tags: EditionTag[] | null;
};

export type SearchEditionsArgs = {
  search_term?: string;
  search_scope?: string;
  playwrights?: string[];
  translators?: string[];
  source_type?: string;
  year_min?: number | null;
  year_max?: number | null;
  status?: string;
  tags?: string[];
  cast_min?: number | null;
  cast_max?: number | null;
  cast_women_min?: number | null;
  cast_women_max?: number | null;
  cast_men_min?: number | null;
  cast_men_max?: number | null;
  cast_nonspecific_min?: number | null;
  cast_nonspecific_max?: number | null;
  monologue_only?: boolean;
  duration_min?: number | null;
  duration_max?: number | null;
  age_groups?: string[];
  verified_only?: boolean;
  has_synopsis?: boolean;
  in_collection?: boolean;
  has_links?: boolean;
  page_number?: number;
  page_size?: number;
  sort_by?: string;
  written_year_min?: number | null;
  written_year_max?: number | null;
  written_year_calendar?: string;
  publishers?: string[];
  source_language?: string;
  page_count_min?: number | null;
  page_count_max?: number | null;
  multiple_editions_only?: boolean;
  has_productions?: boolean;
  group_by_work?: boolean;
  relay_translation_only?: boolean;
  translated_from_language_filter?: string;
};

export type SearchBooksArgs = {
  search_term?: string;
  search_scope?: string;
  playwrights?: string[];
  translators?: string[];
  source_type?: string;
  year_min?: number | null;
  year_max?: number | null;
  status?: string;
  collection_only?: boolean;
  verified_only?: boolean;
  page_number?: number;
  page_size?: number;
  sort_by?: string;
  written_year_min?: number | null;
  written_year_max?: number | null;
  written_year_calendar?: string;
  publishers?: string[];
  source_language?: string;
  page_count_min?: number | null;
  page_count_max?: number | null;
  relay_translation_only?: boolean;
  translated_from_language_filter?: string;
};

export type SearchProductionsArgs = {
  search_term?: string;
  city_filter?: string;
  director_filter?: string;
  festival_filter?: string;
  playwrights?: string[];
  source_type?: string;
  year_min?: number | null;
  year_max?: number | null;
  cast_min?: number | null;
  cast_max?: number | null;
  monologue_only?: boolean;
  duration_min?: number | null;
  duration_max?: number | null;
  age_groups?: string[];
  verified_only?: boolean;
  page_number?: number;
  page_size?: number;
  sort_by?: string;
  written_year_min?: number | null;
  written_year_max?: number | null;
  written_year_calendar?: string;
  source_language_filter?: string;
  relay_translation_only?: boolean;
  translated_from_language_filter?: string;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      books: {
        Row: {
          id: string;
          title_fa: string;
          publisher: string | null;
          isbn: string | null;
          publication_year_solar: number | null;
          publication_year_gregorian: number | null;
          total_page_count: number | null;
          is_collection: boolean;
          publication_status: string;
          format: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title_fa: string;
          publisher?: string | null;
          isbn?: string | null;
          publication_year_solar?: number | null;
          publication_year_gregorian?: number | null;
          total_page_count?: number | null;
          is_collection?: boolean;
          publication_status?: string;
          format?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title_fa?: string;
          publisher?: string | null;
          isbn?: string | null;
          publication_year_solar?: number | null;
          publication_year_gregorian?: number | null;
          total_page_count?: number | null;
          is_collection?: boolean;
          publication_status?: string;
          format?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      curated_list_items: {
        Row: {
          id: string;
          list_id: string;
          edition_id: string;
          position: number;
          curator_note: string | null;
          added_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          list_id: string;
          edition_id: string;
          position?: number;
          curator_note?: string | null;
          added_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          list_id?: string;
          edition_id?: string;
          position?: number;
          curator_note?: string | null;
          added_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'curated_list_items_list_id_fkey';
            columns: ['list_id'];
            isOneToOne: false;
            referencedRelation: 'curated_lists';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'curated_list_items_edition_id_fkey';
            columns: ['edition_id'];
            isOneToOne: false;
            referencedRelation: 'farsi_editions';
            referencedColumns: ['id'];
          },
        ];
      };
      curated_lists: {
        Row: {
          id: string;
          slug: string;
          title: string;
          subtitle: string | null;
          description: string | null;
          category: string;
          list_type: string;
          owner_type: string;
          filter_params: Json;
          is_published: boolean;
          is_featured: boolean;
          display_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          subtitle?: string | null;
          description?: string | null;
          category?: string;
          list_type?: string;
          owner_type?: string;
          filter_params?: JsonInput;
          is_published?: boolean;
          is_featured?: boolean;
          display_order?: number;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          title?: string;
          subtitle?: string | null;
          description?: string | null;
          category?: string;
          list_type?: string;
          owner_type?: string;
          filter_params?: JsonInput;
          is_published?: boolean;
          is_featured?: boolean;
          display_order?: number;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      edit_history: {
        Row: {
          id: string;
          edition_id: string;
          field_name: string;
          old_value: Json | null;
          new_value: Json | null;
          submission_id: string | null;
          changed_at: string | null;
          changed_by: string | null;
        };
        Insert: {
          id?: string;
          edition_id: string;
          field_name: string;
          old_value?: JsonInput | null;
          new_value?: JsonInput | null;
          submission_id?: string | null;
          changed_at?: string | null;
          changed_by?: string | null;
        };
        Update: {
          id?: string;
          edition_id?: string;
          field_name?: string;
          old_value?: JsonInput | null;
          new_value?: JsonInput | null;
          submission_id?: string | null;
          changed_at?: string | null;
          changed_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'edit_history_edition_id_fkey';
            columns: ['edition_id'];
            isOneToOne: false;
            referencedRelation: 'farsi_editions';
            referencedColumns: ['id'];
          },
        ];
      };
      edition_tags: {
        Row: {
          farsi_edition_id: string;
          taxonomy_id: string;
        };
        Insert: {
          farsi_edition_id: string;
          taxonomy_id: string;
        };
        Update: {
          farsi_edition_id?: string;
          taxonomy_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'edition_tags_farsi_edition_id_fkey';
            columns: ['farsi_edition_id'];
            isOneToOne: false;
            referencedRelation: 'farsi_editions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'edition_tags_taxonomy_id_fkey';
            columns: ['taxonomy_id'];
            isOneToOne: false;
            referencedRelation: 'taxonomy';
            referencedColumns: ['id'];
          },
        ];
      };
      external_references: {
        Row: {
          id: string;
          farsi_edition_id: string;
          url: string;
          ref_type: string;
          title: string | null;
          last_checked_at: string | null;
          http_status: number | null;
          is_stale: boolean | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          farsi_edition_id: string;
          url: string;
          ref_type: string;
          title?: string | null;
          last_checked_at?: string | null;
          http_status?: number | null;
          is_stale?: boolean | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          farsi_edition_id?: string;
          url?: string;
          ref_type?: string;
          title?: string | null;
          last_checked_at?: string | null;
          http_status?: number | null;
          is_stale?: boolean | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'external_references_farsi_edition_id_fkey';
            columns: ['farsi_edition_id'];
            isOneToOne: false;
            referencedRelation: 'farsi_editions';
            referencedColumns: ['id'];
          },
        ];
      };
      farsi_editions: {
        Row: {
          id: string;
          work_id: string;
          title_fa: string;
          translator_fa: string[] | null;
          translator_latin: string[];
          translated_from_language: string | null;
          publication_status: string | null;
          publisher: string | null;
          is_in_collection: boolean | null;
          collection_title: string | null;
          publication_year_solar: number | null;
          publication_year_gregorian: number | null;
          original_year: number | null;
          original_year_calendar: string | null;
          original_year_ce: number | null;
          isbn: string | null;
          page_count: number | null;
          page_range: string | null;
          position_in_book: number | null;
          book_id: string | null;
          cast_men: number | null;
          cast_women: number | null;
          cast_nonspecific: number | null;
          cast_total: number | null;
          duration_minutes: number | null;
          cast_age_groups: string[] | null;
          synopsis: string | null;
          is_verified: boolean | null;
          is_auto_hidden: boolean;
          auto_hidden_at: string | null;
          flag_count: number | null;
          submitter_name: string | null;
          submitter_email: string | null;
          submitted_by: string | null;
          script_sample_path: string | null;
          script_sample_page_count: number | null;
          script_sample_note: string | null;
          allow_contact_requests: boolean;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          work_id: string;
          title_fa: string;
          translator_fa?: string[] | null;
          translator_latin?: string[];
          translated_from_language?: string | null;
          publication_status?: string | null;
          publisher?: string | null;
          is_in_collection?: boolean | null;
          collection_title?: string | null;
          publication_year_solar?: number | null;
          publication_year_gregorian?: number | null;
          original_year?: number | null;
          original_year_calendar?: string | null;
          original_year_ce?: number | null;
          isbn?: string | null;
          page_count?: number | null;
          page_range?: string | null;
          position_in_book?: number | null;
          book_id?: string | null;
          cast_men?: number | null;
          cast_women?: number | null;
          cast_nonspecific?: number | null;
          cast_total?: number | null;
          duration_minutes?: number | null;
          cast_age_groups?: string[] | null;
          synopsis?: string | null;
          is_verified?: boolean | null;
          is_auto_hidden?: boolean;
          auto_hidden_at?: string | null;
          flag_count?: number | null;
          submitter_name?: string | null;
          submitter_email?: string | null;
          submitted_by?: string | null;
          script_sample_path?: string | null;
          script_sample_page_count?: number | null;
          script_sample_note?: string | null;
          allow_contact_requests?: boolean;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          work_id?: string;
          title_fa?: string;
          translator_fa?: string[] | null;
          translator_latin?: string[];
          translated_from_language?: string | null;
          publication_status?: string | null;
          publisher?: string | null;
          is_in_collection?: boolean | null;
          collection_title?: string | null;
          publication_year_solar?: number | null;
          publication_year_gregorian?: number | null;
          original_year?: number | null;
          original_year_calendar?: string | null;
          original_year_ce?: number | null;
          isbn?: string | null;
          page_count?: number | null;
          page_range?: string | null;
          position_in_book?: number | null;
          book_id?: string | null;
          cast_men?: number | null;
          cast_women?: number | null;
          cast_nonspecific?: number | null;
          cast_total?: number | null;
          duration_minutes?: number | null;
          cast_age_groups?: string[] | null;
          synopsis?: string | null;
          is_verified?: boolean | null;
          is_auto_hidden?: boolean;
          auto_hidden_at?: string | null;
          flag_count?: number | null;
          submitter_name?: string | null;
          submitter_email?: string | null;
          submitted_by?: string | null;
          script_sample_path?: string | null;
          script_sample_page_count?: number | null;
          script_sample_note?: string | null;
          allow_contact_requests?: boolean;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'farsi_editions_work_id_fkey';
            columns: ['work_id'];
            isOneToOne: false;
            referencedRelation: 'works';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'farsi_editions_book_id_fkey';
            columns: ['book_id'];
            isOneToOne: false;
            referencedRelation: 'books';
            referencedColumns: ['id'];
          },
        ];
      };
      pending_submissions: {
        Row: {
          id: string;
          action_type: Database['public']['Enums']['action_type_enum'];
          status: Database['public']['Enums']['submission_status_enum'];
          payload: Record<string, unknown>;
          edition_id: string | null;
          field_name: string | null;
          submitted_by: string | null;
          submitted_at: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          review_notes: string | null;
        };
        Insert: {
          id?: string;
          action_type: Database['public']['Enums']['action_type_enum'];
          status?: Database['public']['Enums']['submission_status_enum'];
          payload: JsonInput;
          edition_id?: string | null;
          field_name?: string | null;
          submitted_by?: string | null;
          submitted_at?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          review_notes?: string | null;
        };
        Update: {
          id?: string;
          action_type?: Database['public']['Enums']['action_type_enum'];
          status?: Database['public']['Enums']['submission_status_enum'];
          payload?: JsonInput;
          edition_id?: string | null;
          field_name?: string | null;
          submitted_by?: string | null;
          submitted_at?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          review_notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'pending_submissions_edition_id_fkey';
            columns: ['edition_id'];
            isOneToOne: false;
            referencedRelation: 'farsi_editions';
            referencedColumns: ['id'];
          },
        ];
      };
      person_profile_claims: {
        Row: {
          id: string;
          user_id: string;
          person_name: string;
          person_name_norm: string;
          role: string;
          verification_note: string | null;
          verification_url: string | null;
          status: string;
          review_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          person_name: string;
          person_name_norm: string;
          role: string;
          verification_note?: string | null;
          verification_url?: string | null;
          status?: string;
          review_notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          person_name?: string;
          person_name_norm?: string;
          role?: string;
          verification_note?: string | null;
          verification_url?: string | null;
          status?: string;
          review_notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      person_profiles: {
        Row: {
          id: string;
          person_name: string;
          person_name_norm: string;
          role: 'playwright' | 'translator' | 'director' | 'unified';
          bio: string | null;
          birth_year: string | null;
          death_year: string | null;
          nationality: string | null;
          latin_name: string | null;
          aliases: string[];
          awards: string | null;
          social_links: PersonSocialLink[];
          wikipedia_url: string | null;
          website_url: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: string;
          person_name: string;
          person_name_norm: string;
          role: string;
          bio?: string | null;
          birth_year?: string | null;
          death_year?: string | null;
          nationality?: string | null;
          latin_name?: string | null;
          aliases?: string[];
          awards?: string | null;
          social_links?: JsonInput;
          wikipedia_url?: string | null;
          website_url?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: string;
          person_name?: string;
          person_name_norm?: string;
          role?: string;
          bio?: string | null;
          birth_year?: string | null;
          death_year?: string | null;
          nationality?: string | null;
          latin_name?: string | null;
          aliases?: string[];
          awards?: string | null;
          social_links?: JsonInput;
          wikipedia_url?: string | null;
          website_url?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      publisher_profiles: {
        Row: {
          id: string;
          publisher_name: string;
          publisher_name_norm: string;
          description: string | null;
          city: string | null;
          founded_year: string | null;
          website_url: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: string;
          publisher_name: string;
          publisher_name_norm: string;
          description?: string | null;
          city?: string | null;
          founded_year?: string | null;
          website_url?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: string;
          publisher_name?: string;
          publisher_name_norm?: string;
          description?: string | null;
          city?: string | null;
          founded_year?: string | null;
          website_url?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      taxonomy: {
        Row: {
          id: string;
          parent_id: string | null;
          label_fa: string;
          label_en: string | null;
          definition: string | null;
          category: string;
          is_approved: boolean | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          parent_id?: string | null;
          label_fa: string;
          label_en?: string | null;
          definition?: string | null;
          category: string;
          is_approved?: boolean | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          parent_id?: string | null;
          label_fa?: string;
          label_en?: string | null;
          definition?: string | null;
          category?: string;
          is_approved?: boolean | null;
          created_at?: string | null;
        };
        Relationships: [];
      };
      site_feedback: {
        Row: {
          id: string;
          category: string;
          title: string;
          description: string;
          page_path: string | null;
          status: string;
          user_id: string | null;
          guest_contact: string | null;
          admin_reply: string | null;
          internal_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category: string;
          title: string;
          description: string;
          page_path?: string | null;
          status?: string;
          user_id?: string | null;
          guest_contact?: string | null;
          admin_reply?: string | null;
          internal_notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          category?: string;
          title?: string;
          description?: string;
          page_path?: string | null;
          status?: string;
          guest_contact?: string | null;
          admin_reply?: string | null;
          internal_notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_notifications: {
        Row: {
          id: string;
          user_id: string;
          category: string;
          event_type: string;
          title: string;
          body: string | null;
          action_url: string | null;
          entity_type: string | null;
          entity_id: string | null;
          metadata: Record<string, unknown>;
          dedupe_key: string | null;
          is_read: boolean;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category: string;
          event_type: string;
          title: string;
          body?: string | null;
          action_url?: string | null;
          entity_type?: string | null;
          entity_id?: string | null;
          metadata?: JsonInput;
          dedupe_key?: string | null;
          is_read?: boolean;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          is_read?: boolean;
          read_at?: string | null;
        };
        Relationships: [];
      };
      user_notification_preferences: {
        Row: {
          user_id: string;
          contact_borrow: boolean;
          moderation_outcome: boolean;
          person_claim: boolean;
          moderator_queue: boolean;
          lending_reminder: boolean;
          realtime_toasts: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          contact_borrow?: boolean;
          moderation_outcome?: boolean;
          person_claim?: boolean;
          moderator_queue?: boolean;
          lending_reminder?: boolean;
          realtime_toasts?: boolean;
          updated_at?: string;
        };
        Update: {
          contact_borrow?: boolean;
          moderation_outcome?: boolean;
          person_claim?: boolean;
          moderator_queue?: boolean;
          lending_reminder?: boolean;
          realtime_toasts?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_profiles: {
        Row: {
          user_id: string;
          display_name: string | null;
          theater_roles: string[];
          city: string | null;
          bio: string | null;
          website_url: string | null;
          social_url: string | null;
          theme_preference: 'system' | 'light' | 'dark';
          default_view_mode: 'editions' | 'books' | 'productions';
          default_group_by_work: boolean;
          default_page_size: 20 | 50 | 100;
          accept_contact_requests: boolean;
          contact_guidance: string | null;
          auto_fill_reading_dates: boolean;
          show_reading_stats_publicly: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          display_name?: string | null;
          theater_roles?: string[];
          city?: string | null;
          bio?: string | null;
          website_url?: string | null;
          social_url?: string | null;
          theme_preference?: string;
          default_view_mode?: string;
          default_group_by_work?: boolean;
          default_page_size?: number;
          accept_contact_requests?: boolean;
          contact_guidance?: string | null;
          auto_fill_reading_dates?: boolean;
          show_reading_stats_publicly?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          display_name?: string | null;
          theater_roles?: string[];
          city?: string | null;
          bio?: string | null;
          website_url?: string | null;
          social_url?: string | null;
          theme_preference?: string;
          default_view_mode?: string;
          default_group_by_work?: boolean;
          default_page_size?: number;
          accept_contact_requests?: boolean;
          contact_guidance?: string | null;
          auto_fill_reading_dates?: boolean;
          show_reading_stats_publicly?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_reading_lists: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_saved_searches: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          view_mode: 'editions' | 'books' | 'productions';
          query_string: string;
          filters_json: Record<string, unknown>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          view_mode?: string;
          query_string?: string;
          filters_json?: JsonInput;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          view_mode?: string;
          query_string?: string;
          filters_json?: JsonInput;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      works: {
        Row: {
          id: string;
          original_title: string | null;
          title_en: string | null;
          source_language: string | null;
          playwright_fa: string[] | null;
          playwright_latin: string[] | null;
          playwright_aliases: string[] | null;
          alternative_titles: string[] | null;
          written_year: number | null;
          written_year_calendar: string | null;
          written_year_ce: number | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          original_title?: string | null;
          title_en?: string | null;
          source_language?: string | null;
          playwright_fa?: string[] | null;
          playwright_latin?: string[] | null;
          playwright_aliases?: string[] | null;
          alternative_titles?: string[] | null;
          written_year?: number | null;
          written_year_calendar?: string | null;
          written_year_ce?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          original_title?: string | null;
          title_en?: string | null;
          source_language?: string | null;
          playwright_fa?: string[] | null;
          playwright_latin?: string[] | null;
          playwright_aliases?: string[] | null;
          alternative_titles?: string[] | null;
          written_year?: number | null;
          written_year_calendar?: string | null;
          written_year_ce?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      add_staged_production: {
        Args: { p_edition_id: string; p_production: JsonInput };
        Returns: RpcMutationResult;
      };
      admin_get_data_quality_summary: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      admin_get_merge_record_details: {
        Args: { p_kind: string; p_id: string };
        Returns: unknown;
      };
      admin_get_settings: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      admin_list_audit_log: {
        Args: {
          p_source?: string;
          p_search?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: unknown;
      };
      admin_delete_site_feedback: {
        Args: {
          p_id: string;
          p_reason?: string | null;
        };
        Returns: unknown;
      };
      admin_list_operations_health: {
        Args: { p_limit?: number };
        Returns: unknown;
      };
      admin_list_site_feedback: {
        Args: {
          p_status?: string;
          p_category?: string;
          p_search?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: unknown;
      };
      admin_get_user_growth_stats: {
        Args: {
          p_range?: string;
        };
        Returns: unknown;
      };
      admin_list_users: {
        Args: {
          p_search?: string | null;
          p_role?: string | null;
          p_limit?: number;
          p_offset?: number;
          p_sort?: string | null;
        };
        Returns: unknown;
      };
      admin_update_site_feedback: {
        Args: {
          p_id: string;
          p_status: string;
          p_admin_reply?: string | null;
          p_internal_notes?: string | null;
        };
        Returns: unknown;
      };
      admin_merge_books: {
        Args: {
          p_source_book_id: string;
          p_target_book_id: string;
          p_reason?: string | null;
          p_field_choices?: JsonInput;
        };
        Returns: unknown;
      };
      admin_merge_editions: {
        Args: {
          p_source_edition_id: string;
          p_target_edition_id: string;
          p_reason?: string | null;
          p_field_choices?: JsonInput;
        };
        Returns: unknown;
      };
      admin_merge_person: {
        Args: {
          p_source_name: string;
          p_target_name: string;
          p_keep_source_as_alias?: boolean;
          p_reason?: string | null;
        };
        Returns: unknown;
      };
      admin_merge_publishers: {
        Args: {
          p_source_name: string;
          p_target_name: string;
          p_field_choices?: JsonInput;
          p_reason?: string | null;
        };
        Returns: unknown;
      };
      admin_restore_auto_hidden_edition: {
        Args: {
          p_edition_id: string;
          p_dismiss_flags?: boolean;
          p_reason?: string | null;
        };
        Returns: RpcMutationResult;
      };
      admin_retry_contact_notification: {
        Args: { p_request_id: string };
        Returns: RpcMutationResult;
      };
      admin_search_merge_candidates: {
        Args: { p_kind: string; p_query?: string | null; p_limit?: number };
        Returns: unknown;
      };
      admin_set_user_role: {
        Args: {
          p_target_user_id: string;
          p_new_role: Database['public']['Enums']['user_role_enum'];
          p_reason?: string | null;
        };
        Returns: RpcMutationResult;
      };
      admin_set_user_suspension: {
        Args: {
          p_target_user_id: string;
          p_suspend: boolean;
          p_reason?: string | null;
          p_expires_at?: string | null;
        };
        Returns: RpcMutationResult;
      };
      admin_update_setting: {
        Args: { p_key: string; p_value: unknown; p_reason?: string | null };
        Returns: RpcMutationResult;
      };
      approve_pending_submission: {
        Args: { submission_id: string };
        Returns: RpcMutationResult;
      };
      create_collection_book: {
        Args: { p_book: JsonInput; p_plays: JsonInput };
        Returns: RpcMutationResult;
      };
      create_edition_direct: {
        Args: { p_payload: JsonInput };
        Returns: RpcMutationResult;
      };
      create_personal_tag: {
        Args: { p_name: string; p_color?: string };
        Returns: unknown;
      };
      create_staged_play: {
        Args: { p_play: JsonInput; p_productions: JsonInput };
        Returns: RpcMutationResult;
      };
      create_unproduced_play: {
        Args: { p_play: JsonInput };
        Returns: RpcMutationResult;
      };
      delete_my_person_claim: {
        Args: { p_claim_id: string };
        Returns: RpcMutationResult;
      };
      delete_notification: {
        Args: { p_notification_id: string };
        Returns: RpcMutationResult;
      };
      delete_personal_tag: {
        Args: { p_tag_id: string };
        Returns: RpcMutationResult;
      };
      delete_production_direct: {
        Args: { p_production_id: string };
        Returns: RpcMutationResult;
      };
      delete_reading_goal: {
        Args: { p_solar_year: number };
        Returns: RpcMutationResult;
      };
      delete_taxonomy_tag: {
        Args: { p_tag_id: string };
        Returns: unknown;
      };
      extract_plays_from_book: {
        Args: {
          p_book_id: string | null;
          p_replace_edition_id: string | null;
          p_book_title: string;
          p_plays: JsonInput;
        };
        Returns: RpcMutationResult;
      };
      get_account_overview: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_book_detail: {
        Args: { p_book_id: string };
        Returns: GetBookDetailRpcRow[];
      };
      get_catalog_stats: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_curated_list_detail: {
        Args: { p_slug: string };
        Returns: unknown;
      };
      get_edition_contact_status: {
        Args: { p_edition_id: string };
        Returns: unknown;
      };
      get_edition_full: {
        Args: { p_edition_id: string };
        Returns: GetEditionFullRpcRow[];
      };
      get_edition_holders: {
        Args: { p_edition_id: string };
        Returns: unknown;
      };
      get_flagged_editions: {
        Args: Record<PropertyKey, never>;
        Returns: FlaggedEditionItem[];
      };
      get_my_contact_requests: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_my_contributions: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_my_edit_history: {
        Args: { p_limit?: number; p_offset?: number };
        Returns: unknown;
      };
      get_my_library: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_my_notifications: {
        Args: {
          p_limit?: number;
          p_offset?: number;
          p_category?: string | null;
          p_unread_only?: boolean;
        };
        Returns: unknown;
      };
      get_notification_preferences: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_person_claims_for_moderation: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_person_contact_status: {
        Args: { p_person_name: string; p_role?: string | null };
        Returns: unknown;
      };
      get_person_unified_profile: {
        Args: { p_person_name: string };
        Returns: unknown;
      };
      get_public_app_settings: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      get_public_reading_profile: {
        Args: { p_user_id?: string | null; p_person_name?: string | null };
        Returns: unknown;
      };
      get_publisher_editions: {
        Args: { p_publisher: string; p_limit?: number; p_offset?: number };
        Returns: GetPublisherEditionRpcRow[];
      };
      get_publishers_directory: {
        Args: {
          search_query?: string;
          sort_by?: string;
          page_num?: number;
          page_size?: number;
        };
        Returns: Array<{
          publisher_name: string;
          edition_count: number;
          book_count: number;
          latest_year: number | null;
          description: string | null;
          city: string | null;
          founded_year: string | null;
          website_url: string | null;
          total_count: number;
        }>;
      };
      get_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database['public']['Enums']['user_role_enum'];
      };
      get_work_editions_for_comparison: {
        Args: { p_work_id: string };
        Returns: GetWorkComparisonRpcRow[];
      };
      link_existing_edition_to_person: {
        Args: {
          p_edition_id: string;
          p_person_name: string;
          p_role: string;
          p_person_latin?: string | null;
        };
        Returns: RpcMutationResult;
      };
      list_approved_taxonomy_tags: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{
          id: string;
          label_fa: string;
          category: string;
          edition_count: number;
        }>;
      };
      list_curated_lists: {
        Args: { p_include_unpublished?: boolean };
        Returns: Array<{
          id: string;
          slug: string;
          title: string;
          subtitle: string | null;
          description: string | null;
          category: string;
          list_type: string;
          owner_type: string;
          filter_params: Json;
          is_published: boolean;
          is_featured: boolean;
          display_order: number;
          item_count: number;
          created_at: string;
          updated_at: string;
        }>;
      };
      list_people_directory: {
        Args: {
          p_role?: string;
          p_search?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Array<{
          person_name: string;
          latin_names: string[] | null;
          roles: string[] | null;
          work_count: number;
          edition_count: number;
          production_count: number;
          total_count: number;
        }>;
      };
      list_taxonomy_for_moderation: {
        Args: {
          p_search?: string;
          p_category?: string;
          p_approved_filter?: string;
        };
        Returns: Array<{
          id: string;
          label_fa: string;
          category: string;
          is_approved: boolean;
          edition_count: number;
          created_at: string;
        }>;
      };
      merge_taxonomy_tags: {
        Args: { p_source_id: string; p_target_id: string };
        Returns: unknown;
      };
      moderate_flagged_edition: {
        Args: { p_edition_id: string; p_action: string };
        Returns: RpcMutationResult;
      };
      record_edition_interaction: {
        Args: { p_edition_id: string };
        Returns: boolean;
      };
      reject_pending_submission: {
        Args: { submission_id: string; reason?: string | null };
        Returns: RpcMutationResult;
      };
      rename_or_merge_person: {
        Args: {
          p_source_name: string;
          p_target_name: string;
          p_keep_source_as_alias?: boolean;
        };
        Returns: RpcMutationResult;
      };
      report_edition_flag: {
        Args: {
          p_edition_id: string;
          p_flag_type?: string;
          p_description?: string | null;
        };
        Returns: RpcMutationResult;
      };
      resolve_person_latin_names: {
        Args: { p_names: string[]; p_role?: string };
        Returns: Array<{ person_name: string; latin_name: string }>;
      };
      respond_person_contact_request: {
        Args: {
          p_request_id: string;
          p_status: string;
          p_response_message?: string | null;
          p_shared_contact?: string | null;
        };
        Returns: RpcMutationResult;
      };
      review_person_claim: {
        Args: {
          p_claim_id: string;
          p_decision: string;
          p_review_notes?: string | null;
        };
        Returns: RpcMutationResult;
      };
      search_books: {
        Args: SearchBooksArgs;
        Returns: SearchBooksRpcRow[];
      };
      search_books_json: {
        Args: { p_filters?: SearchBooksArgs | JsonInput };
        Returns: SearchBooksRpcRow[];
      };
      search_duplicates: {
        Args: { title_query: string };
        Returns: Array<{
          id: string;
          title_fa: string;
          publisher: string | null;
          publication_status: string;
          publication_year_solar: number | null;
          publication_year_gregorian: number | null;
          translator_fa: string[] | null;
          work_id: string;
          work_playwright_fa: string[] | null;
          work_original_title: string | null;
          similarity_score: number;
        }>;
      };
      search_editions: {
        Args: SearchEditionsArgs;
        Returns: SearchEditionRpcRow[];
      };
      search_editions_for_linking: {
        Args: { search_term: string };
        Returns: Array<{
          edition_id: string;
          title_fa: string;
          translator_fa: string[] | null;
          publisher: string | null;
          publication_year_solar: number | null;
          work_id: string;
          work_original_title: string | null;
          work_title_en: string | null;
          work_playwright_fa: string[] | null;
          work_playwright_latin: string[] | null;
          work_source_language: string;
          work_alternative_titles: string[] | null;
        }>;
      };
      search_editions_json: {
        Args: { p_filters?: SearchEditionsArgs | JsonInput };
        Returns: SearchEditionRpcRow[];
      };
      search_playwrights: {
        Args: { search_term?: string; limit_val?: number };
        Returns: Array<{ name: string }>;
      };
      search_productions: {
        Args: SearchProductionsArgs;
        Returns: SearchProductionRpcRow[];
      };
      search_productions_json: {
        Args: { p_filters?: SearchProductionsArgs | JsonInput };
        Returns: SearchProductionRpcRow[];
      };
      search_publishers: {
        Args: { search_term?: string; limit_val?: number };
        Returns: Array<{ name: string }>;
      };
      search_tags: {
        Args: { search_term?: string; limit_val?: number };
        Returns: Array<{ id: string; label_fa: string }>;
      };
      search_translators: {
        Args: { search_term?: string; limit_val?: number };
        Returns: Array<{ name: string }>;
      };
      mark_all_notifications_read: {
        Args: { p_category?: string | null };
        Returns: RpcMutationResult;
      };
      mark_notification_read: {
        Args: { p_notification_id: string; p_is_read?: boolean };
        Returns: RpcMutationResult;
      };
      set_edition_lending_status: {
        Args: {
          p_edition_id: string;
          p_lending_status: string;
          p_lending_terms?: string | null;
          p_borrower_note?: string | null;
          p_update_lending_terms?: boolean;
          p_update_borrower_note?: boolean;
          p_lending_due_at?: string | null;
          p_update_lending_due_at?: boolean;
        };
        Returns: RpcMutationResult;
      };
      sync_lending_due_notifications: {
        Args: Record<PropertyKey, never>;
        Returns: RpcMutationResult;
      };
      submit_borrow_request: {
        Args: {
          p_holder_ref_id: string;
          p_message: string;
          p_requester_name: string;
          p_requester_group?: string | null;
          p_requester_contact?: string | null;
        };
        Returns: RpcMutationResult;
      };
      submit_person_claim: {
        Args: {
          p_person_name: string;
          p_role: string;
          p_verification_note?: string | null;
          p_verification_url?: string | null;
        };
        Returns: RpcMutationResult;
      };
      submit_person_contact_request: {
        Args: {
          p_person_name: string;
          p_person_role: string;
          p_subject_type: string;
          p_message: string;
          p_requester_name: string;
          p_requester_group?: string | null;
          p_requester_contact?: string | null;
          p_edition_id?: string | null;
        };
        Returns: RpcMutationResult;
      };
      submit_person_profile_suggestion: {
        Args: {
          p_person_name: string;
          p_proposed: JsonInput;
          p_note?: string | null;
        };
        Returns: RpcMutationResult;
      };
      submit_site_feedback: {
        Args: {
          p_category: string;
          p_title: string;
          p_description: string;
          p_page_path?: string | null;
        };
        Returns: RpcMutationResult;
      };
      suggest_search_terms: {
        Args: {
          search_term: string;
          search_scope?: string;
          max_results?: number;
        };
        Returns: Array<{
          suggestion: string;
          category: string;
          score: number;
        }>;
      };
      update_book_details: {
        Args: {
          p_book_id: string;
          p_updates: JsonInput;
          p_sync_editions?: boolean;
        };
        Returns: RpcMutationResult;
      };
      update_edition_direct: {
        Args: {
          p_edition_id: string;
          p_work_updates?: JsonInput;
          p_edition_updates?: JsonInput;
          p_added_tags?: string[];
          p_removed_tags?: string[];
          p_update_refs?: boolean;
          p_refs?: JsonInput;
          p_history?: JsonInput;
        };
        Returns: RpcMutationResult;
      };
      update_notification_preferences: {
        Args: {
          p_contact_borrow?: boolean | null;
          p_moderation_outcome?: boolean | null;
          p_person_claim?: boolean | null;
          p_moderator_queue?: boolean | null;
          p_lending_reminder?: boolean | null;
          p_realtime_toasts?: boolean | null;
        };
        Returns: unknown;
      };
      update_personal_tag: {
        Args: { p_tag_id: string; p_name: string; p_color?: string };
        Returns: RpcMutationResult;
      };
      update_production_direct: {
        Args: { p_production_id: string; p_production: JsonInput };
        Returns: RpcMutationResult;
      };
      update_staged_play_by_owner: {
        Args: { p_edition_id: string; p_play: JsonInput };
        Returns: RpcMutationResult;
      };
      update_unproduced_play_by_owner: {
        Args: { p_edition_id: string; p_play: JsonInput };
        Returns: RpcMutationResult;
      };
      upsert_book_library_entry: {
        Args: {
          p_book_id: string;
          p_reading_status?: string | null;
          p_is_owned?: boolean;
          p_personal_note?: string | null;
          p_list_ids?: string[] | null;
          p_started_at?: string | null;
          p_finished_at?: string | null;
          p_update_dates?: boolean;
          p_tag_ids?: string[] | null;
        };
        Returns: RpcMutationResult;
      };
      upsert_library_entry: {
        Args: {
          p_edition_id: string;
          p_reading_status?: string | null;
          p_is_owned?: boolean;
          p_personal_note?: string | null;
          p_list_ids?: string[] | null;
          p_started_at?: string | null;
          p_finished_at?: string | null;
          p_update_dates?: boolean;
          p_tag_ids?: string[] | null;
        };
        Returns: RpcMutationResult;
      };
      upsert_person_profile_unified: {
        Args: {
          p_person_name: string;
          p_bio?: string | null;
          p_birth_year?: string | null;
          p_death_year?: string | null;
          p_nationality?: string | null;
          p_latin_name?: string | null;
          p_wikipedia_url?: string | null;
          p_website_url?: string | null;
          p_aliases?: string[] | null;
          p_awards?: string | null;
          p_social_links?: JsonInput | null;
        };
        Returns: RpcMutationResult;
      };
      upsert_reading_goal: {
        Args: {
          p_solar_year: number;
          p_target_plays: number;
          p_target_pages?: number | null;
        };
        Returns: RpcMutationResult;
      };
      upsert_taxonomy_tag: {
        Args: {
          p_id?: string | null;
          p_label_fa?: string | null;
          p_category?: string;
          p_is_approved?: boolean;
        };
        Returns: unknown;
      };
    };
    Enums: {
      action_type_enum:
        | 'new_submission'
        | 'edit_suggestion'
        | 'delete_suggestion'
        | 'flag';
      flag_type_enum: 'inaccurate' | 'duplicate' | 'broken_link' | 'spam';
      submission_status_enum: 'pending' | 'approved' | 'rejected';
      user_role_enum: 'guest' | 'contributor' | 'moderator' | 'admin';
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];
export type Enums<T extends keyof Database['public']['Enums']> =
  Database['public']['Enums'][T];
