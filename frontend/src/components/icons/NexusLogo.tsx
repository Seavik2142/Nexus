export function NexusLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="10.25"
        stroke="currentColor"
        strokeWidth="1.5"
        className="opacity-25"
      />
      <path
        d="M5.2 14.9L9.1 18.8C7.1 18.1 5.9 16.9 5.2 14.9Z"
        fill="currentColor"
      />
      <path
        d="M4.5 11.4L12.6 19.5C11.7 19.7 10.8 19.6 9.9 19.4L4.6 14.1C4.4 13.2 4.3 12.3 4.5 11.4Z"
        fill="currentColor"
      />
      <path
        d="M5.7 8.1L15.9 18.3C15.2 18.8 14.5 19.1 13.7 19.3L4.7 10.3C4.9 9.5 5.2 8.8 5.7 8.1Z"
        fill="currentColor"
      />
      <path
        d="M8.3 5.5C12.1 3.7 16.7 5.2 18.5 9C19.8 11.7 19.2 14.8 17.3 16.9L7.1 6.7C7.5 6.2 7.9 5.8 8.3 5.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
