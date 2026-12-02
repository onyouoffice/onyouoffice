/**
 * A run shows one assistant segment per model turn (onTurnEnd seals the
 * current one). Models often write their closing summary in the same turn as
 * the edit and then repeat it word for word in the final turn; the one-shot
 * plan providers, which answer `{text, toolCalls}` together, do it nearly
 * every time. The panel would then print the summary above the "Worked" row
 * and again below it.
 *
 * At run end this blanks the text of the run's earlier segments that equal
 * the final turn's text, so it shows once: on the final segment, which carries
 * the copy and roll-back actions. The earlier segments keep their tools, and
 * entries are never removed (copy and roll-back address them by index).
 */
export function clearEchoedSummary<T extends { role: 'user' | 'assistant'; text: string }>(
  entries: readonly T[],
  finalText: string,
): T[] {
  const final = finalText.trim()
  const next = [...entries]
  if (!final || next.at(-1)?.role !== 'assistant') return next
  // the run's segments: the assistant entries after the last user message
  for (let i = next.length - 2; i >= 0 && next[i]!.role === 'assistant'; i--) {
    if (next[i]!.text.trim() === final) next[i] = { ...next[i]!, text: '' }
  }
  return next
}
