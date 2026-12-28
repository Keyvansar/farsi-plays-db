import { useFormContext, useWatch } from 'react-hook-form';
import TagsSection from './TagsSection';
import ExternalLinksSection from './ExternalLinksSection';
import { SectionHeading } from './OptionalFieldPrimitives';
import OptionalPublicationSection from './OptionalPublicationSection';
import OptionalWorkAndCastSections from './OptionalWorkAndCastSections';

interface OptionalFieldsProps {
  castWarning?: string;
  lockedFields?: Partial<Record<string, boolean>>;
}

export default function OptionalFields({
  castWarning = '',
  lockedFields = {},
}: OptionalFieldsProps) {
  const { control } = useFormContext();
  const publicationStatus = useWatch({ control, name: 'publication_status' }) as string | undefined;
  const isStagedUnpublished = publicationStatus === 'staged_unpublished';

  return (
    <div className="space-y-6 bg-subtle/40 dark:bg-canvas/55 border border-border rounded-xl p-4 sm:p-5">
      {/* ===== Section 1: Publication & Dates ===== */}
      <OptionalPublicationSection
        isStagedUnpublished={isStagedUnpublished}
        lockedFields={lockedFields}
      />

      {/* ===== Sections 2 & 3: Original Work, Titles, Cast & Performance ===== */}
      <OptionalWorkAndCastSections
        castWarning={castWarning}
        isStagedUnpublished={isStagedUnpublished}
        lockedFields={lockedFields}
      />

      {/* ===== Section 4: Tags & External Links ===== */}
      <div className="border-t border-border pt-5 space-y-5">
        <SectionHeading number="۴" title="برچسب‌ها و لینک‌ها" />
        <TagsSection lockedFields={lockedFields} />
        <ExternalLinksSection lockedFields={lockedFields} />
      </div>
    </div>
  );
}
