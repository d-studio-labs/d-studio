/**
 * Line icons for the buttons in a pill, drawn in the text colour so a button's hover and disabled
 * states colour them too.
 *
 * @param {{ children: import('react').ReactNode, size?: number }} props
 * @returns {import('react').ReactElement}
 */
function Icon({ children, size = 18 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{ flex: 'none' }}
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

/** @returns {import('react').ReactElement} a branch: a line from the trunk to a node, and a fork off it to a second */
export const BranchIcon = () => (
  <Icon size={14}>
    <circle cx="6" cy="5" r="2.2" />
    <circle cx="6" cy="19" r="2.2" />
    <circle cx="18" cy="8" r="2.2" />
    <path d="M6 7.2v9.6M18 10.2c0 4.5-4 5.2-9.5 7" />
  </Icon>
)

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
