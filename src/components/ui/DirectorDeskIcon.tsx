import React from 'react';

export interface DirectorDeskIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
}

/**
 * Custom monoline Lucide-compatible icon representing a theater director's
 * rehearsal desk with an angled desk lamp illuminating an open playscript.
 */
export function DirectorDeskIcon({
  size,
  strokeWidth = 1.75,
  className,
  ...props
}: DirectorDeskIconProps) {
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
      {/* Desk tabletop and legs */}
      <path d="M2.5 16h19" />
      <path d="M4.5 16v5" />
      <path d="M19.5 16v5" />

      {/* Open playscript on the left of the desk */}
      <path d="M4.5 16v-3.1c0-.6.45-1.1 1.05-1.1h2.45c.65 0 1.2.55 1.2 1.2V16" />
      <path d="M9.2 13c0-.65.55-1.2 1.2-1.2h2.45c.6 0 1.05.5 1.05 1.1V16" />

      {/* Articulated rehearsal desk lamp on the right */}
      <path d="M17.5 16l2-6.2-2.9-3.6" />
      <path d="M15.9 5.1l-3.6 1.8 2.8 2.8 1.8-3.6a.75.75 0 0 0-1-1z" />
    </svg>
  );
}

export default DirectorDeskIcon;
