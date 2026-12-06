/**
 * New-order chime. Browsers keep audio locked until the person interacts with the page,
 * so one AudioContext is created and resumed on the first tap or key press, then reused.
 */
let context: AudioContext | null = null
const listeners = new Set<() => void>()

function getContext() {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null
  context ??= new AudioContext()
  return context
}

/** True once the browser lets this page play sound. */
export function soundReady() {
  return getContext()?.state === 'running'
}

/** Re-render hook for soundReady(): notified when audio unlocks. */
export function subscribeSound(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Call from a click or key handler to unlock audio. Safe to call repeatedly. */
export async function unlockSound() {
  const ctx = getContext()
  if (!ctx || ctx.state === 'running') return
  try {
    await ctx.resume()
  } catch {
    // Still locked; the next interaction will try again.
  }
  listeners.forEach(listener => listener())
}

export function playNewOrderChime() {
  const ctx = getContext()
  if (!ctx || ctx.state !== 'running') return
  const gain = ctx.createGain()
  gain.gain.value = 0.15
  gain.connect(ctx.destination)
  const playTone = (freq: number, start: number, duration: number) => {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq
    osc.connect(gain)
    osc.start(start)
    osc.stop(start + duration)
  }
  playTone(880, ctx.currentTime, 0.12)
  playTone(1174.66, ctx.currentTime + 0.14, 0.18)
}
