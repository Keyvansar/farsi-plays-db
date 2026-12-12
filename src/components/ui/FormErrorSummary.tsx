import React, { useEffect, useId, useRef } from 'react';
import { AlertCircle } from 'lucide-react';
import type { FormErrorItem } from '../../utils/formErrorUtils';

interface FormErrorSummaryProps {
  items: FormErrorItem[];
  focusTrigger: number;
  title?: string;
  onBeforeFocusField?: (fieldId: string) => void;
}

/**
 * Accessible Error Summary following the GOV.UK Design System pattern:
 * - Programmatically focused via tabIndex={-1} on failed submission (NO role="alert" to avoid double announcements).
 * - Each item links directly to the corresponding invalid field so keyboard and screen-reader users can jump immediately.
 */
export default function FormErrorSummary({
  items,
  focusTrigger,
  title = 'لطفاً خطاهای زیر را بررسی و اصلاح کنید:',
  onBeforeFocusField,
}: FormErrorSummaryProps) {
  const headingId = useId();
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusTrigger > 0 && items.length > 0) {
      summaryRef.current?.focus();
    }
  }, [focusTrigger, items.length]);

  if (items.length === 0) return null;

  const focusField = (fieldId: string) => {
    const target = document.getElementById(fieldId);
    if (target) {
      target.focus();
      return true;
    }
    return false;
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, fieldId: string) => {
    e.preventDefault();
    onBeforeFocusField?.(fieldId);
    if (!focusField(fieldId)) {
      requestAnimationFrame(() => {
        focusField(fieldId);
      });
    }
  };

  return (
    <div
      ref={summaryRef}
      tabIndex={-1}
      aria-labelledby={headingId}
      dir="rtl"
      className="p-4 rounded-xl bg-danger-soft border border-danger/40 text-danger focus:outline-none focus:ring-2 focus:ring-danger/45"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-sm font-bold text-danger">
            {title}
          </h2>
          <ul className="mt-2 space-y-1.5 list-disc ps-5 text-sm">
            {items.map((item) => (
              <li key={`${item.fieldId}-${item.message}`}>
                <a
                  href={`#${item.fieldId}`}
                  onClick={(e) => handleLinkClick(e, item.fieldId)}
                  className="font-semibold underline underline-offset-4 hover:opacity-80"
                >
                  {item.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
