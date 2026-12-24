/**
 * Line icons for the buttons in a pill, drawn in the text colour so a button's hover and disabled
 * states colour them too.
 *
 * @param {{ children: import('react').ReactNode }} props
 * @returns {import('react').ReactElement}
 */
function Icon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/** @returns {import('react').ReactElement} a magnifier with a minus */
export const ZoomOutIcon = () => (
  <Icon>
    <circle cx="10" cy="10" r="6.5" />
    <path d="M15 15l5 5M7.5 10h5" />
  </Icon>
)

/** @returns {import('react').ReactElement} a magnifier with a plus */
export const ZoomInIcon = () => (
  <Icon>
    <circle cx="10" cy="10" r="6.5" />
    <path d="M15 15l5 5M7.5 10h5M10 7.5v5" />
  </Icon>
)

/** @returns {import('react').ReactElement} two chevrons pointing at each other: fit the whole song */
export const FitIcon = () => (
  <Icon>
    <path d="M5 8l4 4-4 4M19 8l-4 4 4 4" />
  </Icon>
)
