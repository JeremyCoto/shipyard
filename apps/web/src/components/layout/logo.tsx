export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight text-text">
      <svg aria-hidden viewBox="0 0 24 24" className="size-5 text-accent">
        <path d="M3 17h18l-2.5 4h-13z" fill="currentColor" opacity="0.35" />
        <path
          d="M6 15V9l6-6 6 6v6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M12 3v12" stroke="currentColor" strokeWidth="1.8" />
      </svg>
      Shipyard
    </span>
  )
}
