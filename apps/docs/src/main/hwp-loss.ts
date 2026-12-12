const labels: Record<string, [string, string]> = {
  'auto-numbering': ['자동 번호', 'Automatic numbering'],
  'auto-numbering-static': ['고정 번호로 변환', 'Numbering converted to text'],
  'deep-nested-tables': ['중첩 표', 'Nested tables'],
  endnotes: ['미주', 'Endnotes'],
  equations: ['수식', 'Equations'],
  footnotes: ['각주', 'Footnotes'],
  images: ['그림', 'Images'],
  'inline-markers': ['본문 기호', 'Inline markers'],
  'ole-objects': ['삽입 개체', 'Embedded objects'],
  shapes: ['도형', 'Shapes'],
  'table-cells-out-of-range': ['범위 밖 표 셀', 'Out-of-range table cells'],
  'textboxes-flattened': ['일반 텍스트로 변환된 글상자', 'Text boxes converted to text'],
}

/** Describe only categories reported by the converter. Never include source text. */
export function hwpLossDetail(
  lang: string,
  dropped: readonly { what: string; count: number }[],
): string {
  if (lang !== 'ko' && lang !== 'en') return ''
  return dropped
    .filter((item) => item.count > 0)
    .map(({ what, count }) => {
      const label = Object.hasOwn(labels, what)
        ? labels[what]![lang === 'ko' ? 0 : 1]
        : lang === 'ko'
          ? '기타'
          : 'Other'
      return label + ' ' + count
    })
    .join(' · ')
}
