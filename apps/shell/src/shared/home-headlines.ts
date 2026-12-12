export const HOME_HEADLINES = [
  { en: 'Start with an idea.', ko: '아이디어 하나로 시작해 보세요.' },
  { en: 'What will you create today?', ko: '오늘은 무엇을 만들까요?' },
  { en: 'From thought to draft.', ko: '생각에서 초안까지.' },
  { en: 'Make it happen.', ko: '생각을 현실로 만들어 보세요.' },
] as const

// Show the first line once, then exhaust each shuffle before starting another.
export function nextHeadline(previous: unknown, random = Math.random): number[] {
  const indices = HOME_HEADLINES.map((_, i) => i)
  if (
    !Array.isArray(previous) ||
    !previous.length ||
    !previous.every((i) => indices.includes(i)) ||
    new Set(previous).size !== previous.length
  ) {
    return [0]
  }
  if (previous.length > 1) return previous.slice(1)
  const pool = indices.filter((i) => i !== previous[0])
  const order = pool.splice(Math.floor(random() * pool.length), 1)
  pool.push(previous[0])
  while (pool.length) order.push(...pool.splice(Math.floor(random() * pool.length), 1))
  return order
}
