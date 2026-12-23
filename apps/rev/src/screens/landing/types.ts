export type LandingProps = {
  /** Whether this device is paired; an unpaired one can only pair. */
  paired: boolean
  /** Leaves the landing for a route. */
  onOpen: (to: string) => void
}
