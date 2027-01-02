const CIRCLE = <circle cx="12" cy="12" r="9" />;

// The drawings of the design: one for each column, and the pull request.
const ICONS = {
  backlog: (
    <>
      {CIRCLE}
      <path d="M8 12h8" />
    </>
  ),
  "in-progress": (
    <>
      {CIRCLE}
      <path d="M12 7a5 5 0 0 1 0 10z" fill="currentColor" />
    </>
  ),
  "in-review": (
    <>
      {CIRCLE}
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
    </>
  ),
  done: (
    <>
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d="m8 12 3 3 5-6" className="stroke-background" />
    </>
  ),
  "pull-request": (
    <>
      <circle cx="6" cy="5" r="2.5" />
      <circle cx="6" cy="19" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M6 8v8M12 5h3a3 3 0 0 1 3 3v8" />
    </>
  ),
};

export interface IBoardIconProps {
  readonly name: keyof typeof ICONS;
}

export function BoardIcon({ name }: IBoardIconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${name === "pull-request" ? "size-3.5" : "size-4"} ${name === "done" ? "text-success" : ""}`}
    >
      {ICONS[name]}
    </svg>
  );
}
