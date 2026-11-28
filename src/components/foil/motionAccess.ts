/**
 * iOS Safari only gives pages the phone's tilt after the user allows it, and only when asked
 * from inside a tap. Elsewhere tilt is available without asking (or isn't, on desktop).
 */
export async function requestMotionAccess() {
  const D = (typeof DeviceOrientationEvent !== 'undefined' ? DeviceOrientationEvent : undefined) as
    | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
    | undefined
  if (D && typeof D.requestPermission === 'function') {
    try {
      await D.requestPermission()
    } catch {
      // Declined or unavailable: the foil falls back to finger and idle lighting.
    }
  }
}
