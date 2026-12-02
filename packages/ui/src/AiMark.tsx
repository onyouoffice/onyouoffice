export interface AiMarkProps {
  size?: number
  className?: string
}

/**
 * Neutral mark for the AI entry points (ribbon button, panel header, launcher
 * chips): a monochrome Paige silhouette, a page with a folded corner and two
 * eyes, tilted -6 degrees. It is the same whichever companion the user picked
 * and names no AI vendor, so it stays correct for any connected provider.
 *
 * Drawn inline with `currentColor` so it follows the surrounding text color in
 * both themes and stays crisp at device resolution.
 */
export function AiMark({ size = 18, className }: AiMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <g transform="rotate(-6 12 12)">
        <path
          fillRule="evenodd"
          d="M7.9 2.6H13.7L19.3 8.2V18.2A3.2 3.2 0 0 1 16.1 21.4H7.9A3.2 3.2 0 0 1 4.7 18.2V5.8A3.2 3.2 0 0 1 7.9 2.6Z M7.75 12.6A1.6 1.75 0 0 0 10.95 12.6A1.6 1.75 0 0 0 7.75 12.6Z M13.05 12.6A1.6 1.75 0 0 0 16.25 12.6A1.6 1.75 0 0 0 13.05 12.6Z M13.7 2.6V6.6A1.6 1.6 0 0 0 15.3 8.2H19.3Z"
        />
        <path opacity=".5" d="M13.7 2.6V6.6A1.6 1.6 0 0 0 15.3 8.2H19.3Z" />
      </g>
    </svg>
  )
}
