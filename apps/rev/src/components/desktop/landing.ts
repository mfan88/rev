/** Whether the landing screen was shown in this app launch (module state, reset on reload). */
let seen = false
export const landingSeen = () => seen
export const markLandingSeen = () => {
  seen = true
}
