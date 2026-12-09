/** Today's date in the user's time zone, as yyyy-mm-dd. */
export function todayIso(): string {
  const d = new Date()
  const off = d.getTimezoneOffset() * 60_000
  return new Date(d.getTime() - off).toISOString().slice(0, 10)
}
