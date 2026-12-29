// ===== Core domain types for the plays database =====

export type PublicationStatus =
  | 'published'
  | 'in_press'
  | 'unpublished'
  | 'staged_unpublished'
  | 'unproduced'
  | 'manuscript'
  | 'digital'
  | 'unofficial'
  | 'online';

export type CastAgeGroup = 'child' | 'teen' | 'young_adult' | 'middle_aged' | 'elderly';

export type WrittenYearCalendar = 'solar' | 'gregorian';

export type SourceLanguage =
  | 'fa'
  | 'en'
  | 'fr'
  | 'es'
  | 'el'
  | 'ru'
  | 'de'
  | 'it'
  | 'ar'
  | 'no'
  | 'pl'
  | 'cs'
  | 'ja'
  | 'la'
  | 'da'
  | 'hr'
  | 'ca'
  | 'ro'
  | 'fi'
  | 'nl'
  | 'sv'
  | 'pt'
  | 'hy'
  | 'is'
  | 'hu'
  | 'sa';

export type ExternalRefType = 'ebook' | 'article' | 'review' | 'video' | 'other';

export type FlagType =
  | 'wrong_info'
  | 'wrong_title'
  | 'wrong_author'
  | 'wrong_translator'
  | 'wrong_year'
  | 'duplicate'
  | 'spam'
  | 'copyright'
  | 'inappropriate_content'
  | 'collection_split'
  | 'other';

export type SearchScope = 'all' | 'title' | 'author' | 'translator' | 'publisher' | 'synopsis';

export interface Work {
  id: string;
  original_title: string | null;
  title_en?: string | null;
  playwright_fa: string[];
  playwright_latin?: string[];
  source_language: string;
  alternative_titles: string[];
}

export interface Taxonomy {
  id: string;
  label_fa: string;
}

export interface EditionTag {
  taxonomy_id: string;
  taxonomy: Taxonomy;
}

export interface ExternalReference {
  id?: string;
  url: string;
  ref_type: string;
  title?: string | null;
}

export interface ProductionCrewMember {
  role: string;
  name: string;
}

export interface Production {
  id: string;
  work_id: string;
  farsi_edition_id: string;
  director_fa: string[];
  cast_fa?: string[];
  crew?: ProductionCrewMember[];
  venue: string | null;
  city: string | null;
  year_solar: number | null;
  year_gregorian: number | null;
  theater_group: string | null;
  festival: string | null;
  source_url: string | null;
  notes: string | null;
  is_premiere: boolean;
  is_verified: boolean;
  is_auto_hidden?: boolean;
  can_edit?: boolean;
  created_at?: string;
}

export interface FlaggedEditionItem {
  edition_id: string;
  work_id: string;
  title_fa: string;
  playwright_fa: string[];
  publication_status: string;
  is_verified: boolean;
  is_auto_hidden: boolean;
  auto_hidden_at: string | null;
  flag_count: number;
  distinct_flagger_count: number;
  submitted_by: string | null;
  created_at: string;
  premiere: {
    director_fa?: string[];
    venue?: string | null;
    city?: string | null;
    year_solar?: number | null;
    festival?: string | null;
  } | null;
  open_flags: Array<{
    id: string;
    flag_type: string;
    description: string | null;
    created_at: string;
  }>;
}

export interface BookPlaySummary {
  edition_id: string;
  work_id: string;
  title_fa: string;
  original_title: string | null;
  title_en: string | null;
  source_language: string;
  playwright_fa: string[];
  playwright_latin?: string[];
  translator_fa: string[];
  page_count: number | null;
  page_range: string | null;
  position_in_book: number | null;
  cast_total: number | null;
  duration_minutes?: number | null;
  tags?: string[];
  is_verified: boolean;
}

export interface Book {
  id: string;
  title_fa: string;
  publisher: string | null;
  isbn: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  total_page_count: number | null;
  is_collection: boolean;
  publication_status: string;
  play_count: number;
  playwrights_fa: string[];
  translators_fa: string[];
  plays: BookPlaySummary[];
  external_references?: ExternalReference[];
  created_at?: string | null;
}

export interface Edition {
  id: string;
  work_id: string;
  title_fa: string;
  publisher: string | null;
  publication_status: string;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar?: WrittenYearCalendar | null;
  page_count: number | null;
  page_range?: string | null;
  position_in_book?: number | null;
  isbn: string | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes?: number | null;
  cast_age_groups?: string[];
  is_in_collection: boolean;
  collection_title: string | null;
  translator_fa: string[];
  translator_latin?: string[];
  translated_from_language?: string | null;
  is_verified: boolean;
  is_auto_hidden?: boolean;
  can_edit_play?: boolean;
  submitted_by?: string | null;
  flag_count: number;
  script_sample_path?: string | null;
  script_sample_page_count?: number | null;
  script_sample_note?: string | null;
  allow_contact_requests?: boolean;
  book_id?: string | null;
  book_title_fa?: string | null;
  book_total_page_count?: number | null;
  book_is_collection?: boolean;
  book_play_count?: number;
  work_edition_count?: number;
  matched_edition_count?: number;
  works?: Work;
  edition_tags?: EditionTag[];
  external_references?: ExternalReference[];
  productions?: Production[];
  production_count?: number;
  premiere_year_solar?: number | null;
  created_at?: string | null;
}

export type SortOption =
  | 'newest'
  | 'oldest'
  | 'written_year_desc'
  | 'written_year_asc'
  | 'title_asc'
  | 'title_desc'
  | 'pages_desc'
  | 'pages_asc'
  | 'cast_asc'
  | 'cast_desc'
  | 'created_desc'
  | 'created_asc';

export type DuplicateMatch = Omit<Edition, 'work_id' | 'is_verified' | 'flag_count'> & {
  work_id?: string;
  is_verified?: boolean;
  flag_count?: number;
};

export type LockedFieldsMap = Partial<Record<string, boolean>>;

export type UserRole = 'guest' | 'contributor' | 'moderator' | 'admin';

export interface SearchFilters {
  playwrights: string[];
  translators: string[];
  publishers: string[];
  sourceType: 'all' | 'fa' | 'translated';
  sourceLanguage: string;
  relayTranslationOnly?: boolean;
  translatedFromLanguage?: string;
  yearMin: string;
  yearMax: string;
  writtenYearMin: string;
  writtenYearMax: string;
  writtenYearCalendar: WrittenYearCalendar;
  pageCountMin: string;
  pageCountMax: string;
  status: string;
  tags: string[];
  castMin: string;
  castMax: string;
  castWomenMin: string;
  castWomenMax: string;
  castMenMin: string;
  castMenMax: string;
  castNonspecificMin: string;
  castNonspecificMax: string;
  monologueOnly: boolean;
  durationMin: string;
  durationMax: string;
  ageGroups: string[];
  verifiedOnly: boolean;
  hasSynopsis: boolean;
  inCollection: boolean;
  hasLinks: boolean;
  multipleEditionsOnly: boolean;
  hasProductions: boolean;
  director: string;
  city: string;
  festival: string;
}

export interface ExternalReferenceInput {
  url: string;
  ref_type: string;
  title?: string;
}

export type PersonRole = 'playwright' | 'translator' | 'director';

export interface PersonSocialLink {
  label: string;
  url: string;
}

export interface PersonProfile {
  id: string;
  person_name: string;
  person_name_norm: string;
  role: PersonRole | 'unified';
  bio: string | null;
  birth_year: string | null;
  death_year: string | null;
  nationality: string | null;
  latin_name: string | null;
  wikipedia_url: string | null;
  website_url: string | null;
  aliases?: string[];
  awards?: string | null;
  social_links?: PersonSocialLink[];
  updated_at?: string;
}

export interface DirectedProductionItem {
  id: string;
  edition_id: string;
  work_id: string;
  title_fa: string;
  original_title: string | null;
  playwright_fa: string[];
  translator_fa: string[];
  publication_status: string;
  director_fa: string[];
  cast_fa?: string[] | null;
  crew?: ProductionCrewMember[] | null;
  venue: string | null;
  city: string | null;
  year_solar: number | null;
  year_gregorian: number | null;
  theater_group: string | null;
  festival: string | null;
  source_url: string | null;
  notes: string | null;
  is_premiere: boolean;
  is_verified: boolean;
}

export interface UnifiedPersonProfile {
  success: boolean;
  person_name: string;
  canonical_person_name?: string;
  resolved_from_alias?: string | null;
  person_name_norm: string;
  can_self_edit?: boolean;
  roles: PersonRole[];
  counts: {
    playwright_works: number;
    playwright_editions: number;
    translator_works: number;
    translator_editions: number;
    director_productions: number;
  };
  latin_names: string[];
  bio_profile: PersonProfile | null;
  directed_productions: DirectedProductionItem[];
  contact_status: PersonContactStatus;
}

export interface PublisherSummary {
  publisher_name: string;
  edition_count: number;
  book_count: number;
  latest_year: number | null;
  description: string | null;
  city: string | null;
  founded_year: string | null;
  website_url: string | null;
  total_count?: number;
}

export interface PublisherProfile {
  id: string;
  publisher_name: string;
  publisher_name_norm: string;
  description: string | null;
  city: string | null;
  founded_year: string | null;
  website_url: string | null;
  updated_at?: string;
}

export interface EditionSubmissionPayload {
  title_fa: string;
  playwright_fa: string[];
  playwright_latin: string[];
  source_language: string;
  translated_from_language?: string | null;
  translator_fa: string[];
  translator_latin?: string[];
  publication_status: string;
  publisher: string | null;
  is_in_collection: boolean;
  collection_title: string | null;
  original_title: string | null;
  title_en: string | null;
  alternative_titles: string[];
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar?: WrittenYearCalendar | null;
  isbn: string | null;
  page_count: number | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[];
  synopsis: string | null;
  tags: string[];
  external_references: ExternalReferenceInput[];
  submitter_name: string | null;
  submitter_email: string | null;
}

export interface PendingSubmission {
  id: string;
  action_type: string;
  edition_id: string | null;
  field_name: string | null;
  submitted_by: string | null;
  payload: Record<string, unknown>;
  status: string;
  submitted_at: string;
}

export interface MyContributionSubmission {
  id: string;
  action_type: string;
  edition_id: string | null;
  field_name: string | null;
  status: string;
  review_notes: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  payload: Record<string, unknown>;
  edition_title: string | null;
}

export interface MySubmittedEdition {
  edition_id: string;
  work_id: string;
  title_fa: string;
  playwright_fa: string[];
  publication_status: string;
  is_verified: boolean;
  is_auto_hidden: boolean;
  can_edit_play: boolean;
  production_count: number;
  created_at: string;
  premiere: {
    director_fa?: string[];
    venue?: string | null;
    city?: string | null;
    year_solar?: number | null;
  } | null;
}

export interface MyContributionsResponse {
  success: boolean;
  submissions: MyContributionSubmission[];
  staged_editions: MySubmittedEdition[];
}

export type ReadingStatus = 'want_to_read' | 'reading' | 'read' | 'dropped';
export type LendingStatus = 'private' | 'available' | 'lent';
export type ThemePreference = 'system' | 'light' | 'dark';
export type ContactSubjectType =
  | 'contact_info'
  | 'read_script'
  | 'stage_rights'
  | 'collaboration'
  | 'borrow_copy';
export type ContactTargetRole = PersonRole | 'holder';
export type ContactRequestStatus = 'pending' | 'responded' | 'declined';
export type PersonClaimStatus = 'pending' | 'approved' | 'rejected';

export interface UserAccountProfile {
  user_id: string;
  display_name: string | null;
  theater_roles: string[];
  city: string | null;
  bio: string | null;
  website_url: string | null;
  social_url: string | null;
  theme_preference: ThemePreference;
  default_view_mode: 'editions' | 'books' | 'productions';
  default_group_by_work: boolean;
  default_page_size: 20 | 50 | 100;
  accept_contact_requests: boolean;
  contact_guidance: string | null;
  auto_fill_reading_dates?: boolean;
  show_reading_stats_publicly?: boolean;
  updated_at?: string;
}

export type PersonalTagColor = 'accent' | 'success' | 'warning' | 'danger' | 'neutral';

export interface UserReadingList {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  item_count: number;
  play_count?: number;
  book_count?: number;
}

export interface UserPersonalTag {
  id: string;
  name: string;
  color: PersonalTagColor;
  created_at?: string;
  updated_at?: string;
  item_count: number;
  play_count?: number;
  book_count?: number;
}

export interface UserReadingGoal {
  solar_year: number;
  target_plays: number;
  target_pages: number | null;
  updated_at?: string;
}

export interface LibraryPreferences {
  auto_fill_reading_dates: boolean;
  show_reading_stats_publicly: boolean;
}

export interface UserLibraryEntry {
  id: string;
  edition_id: string;
  reading_status: ReadingStatus | null;
  is_owned: boolean;
  lending_status?: LendingStatus;
  lending_terms?: string | null;
  borrower_note?: string | null;
  legacy_lending_note?: string | null;
  lending_due_at?: string | null;
  personal_note: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  created_at: string;
  updated_at: string;
  title_fa: string;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  publication_status: string;
  translator_fa: string[] | null;
  page_count: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  playwright_fa: string[] | null;
  original_title: string | null;
  source_language: string | null;
  list_ids: string[];
  tag_ids?: string[];
}

export interface UserBookLibraryEntry {
  id: string;
  book_id: string;
  reading_status: ReadingStatus | null;
  is_owned: boolean;
  personal_note: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  created_at: string;
  updated_at: string;
  title_fa: string;
  publisher: string | null;
  isbn: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  publication_status: string;
  total_page_count: number | null;
  is_collection: boolean;
  play_count: number;
  playwrights_fa: string[];
  translators_fa: string[];
  list_ids: string[];
  tag_ids: string[];
}

export interface MyLibraryResponse {
  success: boolean;
  lists: UserReadingList[];
  tags?: UserPersonalTag[];
  entries: UserLibraryEntry[];
  book_entries?: UserBookLibraryEntry[];
  goals?: UserReadingGoal[];
  preferences?: LibraryPreferences;
}

export interface PublicReadingEntry {
  edition_id: string;
  reading_status: Extract<ReadingStatus, 'read' | 'reading'>;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string;
  title_fa: string;
  publisher: string | null;
  publication_year_solar: number | null;
  translator_fa: string[] | null;
  page_count: number | null;
  playwright_fa: string[] | null;
  source_language: string | null;
}

export interface PublicReadingProfileResponse {
  success: boolean;
  is_public: boolean;
  found?: boolean;
  is_self?: boolean;
  reader?: {
    user_id: string;
    display_name: string;
    city: string | null;
    theater_roles: string[];
    bio: string | null;
    claimed_persons: Array<{
      person_name: string;
      role: PersonRole;
      created_at?: string;
    }>;
  };
  goals?: UserReadingGoal[];
  entries?: PublicReadingEntry[];
}

export interface UserSavedSearch {
  id: string;
  user_id: string;
  name: string;
  view_mode: 'editions' | 'books' | 'productions';
  query_string: string;
  filters_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface PersonProfileClaim {
  id: string;
  user_id?: string;
  person_name: string;
  person_name_norm: string;
  role: PersonRole;
  verification_note: string | null;
  verification_url: string | null;
  status: PersonClaimStatus;
  review_notes: string | null;
  reviewed_at?: string | null;
  created_at: string;
  user_display_name?: string;
  user_email?: string;
}

export interface PersonContactStatus {
  is_claimed: boolean;
  accepts_contact: boolean;
  contact_guidance: string | null;
  is_self: boolean;
  claimed_role?: PersonRole | null;
}

export interface EditionContactStatus {
  can_contact: boolean;
  source: 'claimed_person' | 'unproduced_owner' | null;
  person_name: string | null;
  person_role: PersonRole;
  contact_guidance: string | null;
  is_self: boolean;
}

export interface EditionHolder {
  holder_ref_id: string;
  display_name: string;
  city: string | null;
  lending_status: Exclude<LendingStatus, 'private'>;
  lending_terms: string | null;
  is_self: boolean;
  updated_at: string;
}

export interface EditionHoldersResponse {
  requires_auth: boolean;
  available_count: number;
  lent_count: number;
  holders: EditionHolder[];
}

export interface PersonContactRequest {
  id: string;
  person_name: string;
  person_role: ContactTargetRole;
  edition_id: string | null;
  edition_title: string | null;
  subject_type: ContactSubjectType;
  requester_name: string;
  requester_group: string | null;
  requester_contact: string | null;
  message: string;
  status: ContactRequestStatus;
  response_message: string | null;
  shared_contact: string | null;
  created_at: string;
  responded_at: string | null;
}

export interface MyEditHistoryItem {
  id: string;
  edition_id: string | null;
  edition_title: string | null;
  field_name: string;
  old_value: unknown;
  new_value: unknown;
  changed_at: string;
}

export interface AccountOverviewResponse {
  success: boolean;
  profile: UserAccountProfile | null;
  library: {
    total: number;
    owned: number;
    want_to_read: number;
    reading: number;
    read: number;
    dropped: number;
    lists_count: number;
  };
  saved_searches_count: number;
  contributions: {
    submissions_total: number;
    submissions_approved: number;
    submissions_pending: number;
    submissions_rejected: number;
    staged_plays: number;
    direct_edits: number;
  };
  claims: PersonProfileClaim[];
  contacts: {
    pending_incoming: number;
    outgoing_total: number;
  };
}

export type NotificationCategory =
  | 'contact_borrow'
  | 'moderation_outcome'
  | 'person_claim'
  | 'moderator_queue'
  | 'lending_reminder';

export interface UserNotification {
  id: string;
  user_id: string;
  category: NotificationCategory;
  event_type: string;
  title: string;
  body: string | null;
  action_url: string | null;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  contact_borrow: boolean;
  moderation_outcome: boolean;
  person_claim: boolean;
  moderator_queue: boolean;
  lending_reminder: boolean;
  realtime_toasts: boolean;
  updated_at?: string | null;
}

export interface NotificationsPageResponse {
  success: boolean;
  items: UserNotification[];
  unread_count: number;
  scoped_unread_count?: number;
  total_count: number;
  has_more: boolean;
}


