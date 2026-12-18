import React from 'react';

export interface CuratedListsIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
}

/**
 * Custom monoline Lucide-compatible icon representing curated thematic lists
 * as two stacked catalog cards.
 */
export function CuratedListsIcon({
  size,
  strokeWidth = 1.75,
  className,
  ...props
}: CuratedListsIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M7.5 7.5V5.5A1.5 1.5 0 0 1 9 4h10.5A1.5 1.5 0 0 1 21 5.5V15a1.5 1.5 0 0 1-1.5 1.5H17.5" />
      <rect x="3" y="7.5" width="14.5" height="12.5" rx="2" />
      <path d="M6.5 12h7.5" />
      <path d="M9.5 15.5h4.5" />
    </svg>
  );
}

export default CuratedListsIcon;
