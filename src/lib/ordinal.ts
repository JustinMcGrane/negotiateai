// English ordinal suffix for a whole number: 1st, 2nd, 3rd, 22nd, 11th.
export function ordinal(n: number): string {
  const value = Math.round(n)
  const abs = Math.abs(value)
  const mod100 = abs % 100
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`
  switch (abs % 10) {
    case 1: return `${value}st`
    case 2: return `${value}nd`
    case 3: return `${value}rd`
    default: return `${value}th`
  }
}
