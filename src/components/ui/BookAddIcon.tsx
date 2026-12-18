interface BookAddIconProps {
  className?: string;
}

export default function BookAddIcon({ className }: BookAddIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H13" />
      <path d="M20 11v10a1 1 0 0 1-1 1H6.5a2.5 2.5 0 0 1 0-5H20" />
      <path d="M18.5 2.5v6" />
      <path d="M15.5 5.5h6" />
    </svg>
  );
}
