/** A soft two-tone bell, made with WebAudio (no sound files). */

let ctx: AudioContext | null = null

/** Call from a tap once, so the browser allows sound later. */
export function unlockSound() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

export function bell() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    for (const [freq, at] of [
      [880, 0],
      [660, 0.45],
      [880, 1.2],
      [660, 1.65],
    ] as const) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, now + at)
      g.gain.exponentialRampToValueAtTime(0.25, now + at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + 1.1)
      o.connect(g).connect(ctx.destination)
      o.start(now + at)
      o.stop(now + at + 1.2)
    }
  } catch {
    /* no sound available */
  }
}
