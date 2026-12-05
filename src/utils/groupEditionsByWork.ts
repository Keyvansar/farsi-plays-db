import type { Edition } from '../types';

export interface WorkGroup {
  workId: string;
  primaryTitle: string;
  originalTitle: string | null;
  titleEn: string | null;
  playwrights: string[];
  playwrightsLatin: string[];
  sourceLanguage: string;
  totalWorkEditions: number;
  editions: Edition[];
}

/**
 * Groups a flat list of editions by their parent `work_id`, preserving
 * the order in which each work first appears.
 */
export function groupEditionsByWork(editions: Edition[]): WorkGroup[] {
  const groups: WorkGroup[] = [];
  const byWorkId = new Map<string, WorkGroup>();

  for (const edition of editions) {
    const workId = edition.work_id || edition.works?.id || `edition-${edition.id}`;
    const existing = byWorkId.get(workId);
    if (existing) {
      existing.editions.push(edition);
      if ((edition.work_edition_count || 0) > existing.totalWorkEditions) {
        existing.totalWorkEditions = edition.work_edition_count || existing.editions.length;
      }
      continue;
    }

    const group: WorkGroup = {
      workId,
      primaryTitle: edition.title_fa,
      originalTitle: edition.works?.original_title || null,
      titleEn: edition.works?.title_en || null,
      playwrights: edition.works?.playwright_fa || [],
      playwrightsLatin: edition.works?.playwright_latin || [],
      sourceLanguage: edition.works?.source_language || 'fa',
      totalWorkEditions: Math.max(edition.work_edition_count || 1, 1),
      editions: [edition],
    };
    byWorkId.set(workId, group);
    groups.push(group);
  }

  return groups;
}
