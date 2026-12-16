import type { PersonalTagColor } from '../../types';

export const PERSONAL_TAG_COLORS: Array<{
  value: PersonalTagColor;
  label: string;
  dotClass: string;
  activeClass: string;
  textClass: string;
}> = [
  {
    value: 'accent',
    label: 'نفتی',
    dotClass: 'bg-accent',
    activeClass: 'bg-accent-soft text-accent border-accent/45',
    textClass: 'text-accent',
  },
  {
    value: 'success',
    label: 'سبز',
    dotClass: 'bg-success',
    activeClass: 'bg-success-soft text-success border-success/40',
    textClass: 'text-success',
  },
  {
    value: 'warning',
    label: 'کهربایی',
    dotClass: 'bg-warning',
    activeClass: 'bg-warning-soft text-warning border-warning/40',
    textClass: 'text-warning',
  },
  {
    value: 'danger',
    label: 'زرشکی',
    dotClass: 'bg-danger',
    activeClass: 'bg-danger-soft text-danger border-danger/35',
    textClass: 'text-danger',
  },
  {
    value: 'neutral',
    label: 'خنثی',
    dotClass: 'bg-ink-muted',
    activeClass: 'bg-subtle text-ink border-border-strong',
    textClass: 'text-ink-muted',
  },
];

export function getPersonalTagColorMeta(color?: PersonalTagColor | string | null) {
  return PERSONAL_TAG_COLORS.find((c) => c.value === color) || PERSONAL_TAG_COLORS[0];
}
