// Use a greeting as a temporary label until the reader states the task.
// Match whole messages so "Hi, prepare a report" still carries its subject.
const greeting =
  /^(?:안녕(?:하세요|하십니까|하세용|하세여)?|반가워(?:요)?|도와줘(?:요)?|도와주세요|hi(?: there)?|hello(?: there)?|hey|good (?:morning|afternoon|evening)|can you help(?: me)?|你好|您好|こんにちは)[\s.!?,~。！？👋😊]*$/iu

export function titleQuestion(
  messages: Iterable<{ role?: string; text?: string }>,
): string | undefined {
  let fallback: string | undefined
  for (const message of messages) {
    if (message.role !== 'user' || typeof message.text !== 'string' || !message.text.trim())
      continue
    fallback ??= message.text
    if (!greeting.test(message.text.trim())) return message.text
  }
  return fallback
}
