import { describe, expect, it } from 'vitest'
import { checkedSheetDraft, sheetRequest } from '../src/renderer/src/sheet-draft'

const text = 'Make a budget spreadsheet: food 300, transit 100 and a total'
const data = {
  title: 'Budget',
  headers: ['Item', 'Amount'],
  items: [
    ['Food', 300],
    ['Transit', 100],
  ],
  total: 'Total',
}

describe('single-sheet creation', () => {
  it('checks the source amounts and computes the only allowed formula locally', () => {
    expect(sheetRequest(text)?.items).toEqual([
      ['food', 300],
      ['transit', 100],
    ])
    expect(checkedSheetDraft(sheetRequest(text)!, JSON.stringify(data))?.values).toEqual([
      data.headers,
      ...data.items,
      ['Total', '=SUM(B2:B3)'],
    ])
  })

  it('expands Korean amount units', () => {
    expect(
      sheetRequest(
        '월간 예산 스프레드시트를 만들어 줘. 식비 30만 원, 교통비 10만 원을 넣고 합계는 SUM 수식으로 계산해 줘. 하나의 시트로 만들어 줘.',
      )?.items,
    ).toEqual([
      ['식비', 300000],
      ['교통비', 100000],
    ])
  })

  it('checks Korean count lists and preserves the requested columns and order', () => {
    const request = sheetRequest(
      '사과 3개, 배 2개를 품목과 수량 두 열로 정리한 새 스프레드시트를 만들어 줘.',
    )!
    const draft = {
      title: '과일 수량표',
      headers: ['품목', '수량'],
      items: [
        ['사과', 3],
        ['배', 2],
      ],
      total: null,
    }
    expect(checkedSheetDraft(request, JSON.stringify(draft))?.values).toEqual([
      draft.headers,
      ...draft.items,
    ])
    expect(
      checkedSheetDraft(request, JSON.stringify({ ...draft, headers: ['종류', '금액'] })),
    ).toBeUndefined()
    expect(
      checkedSheetDraft(
        request,
        JSON.stringify({
          ...draft,
          items: [
            ['사과', 2],
            ['배', 3],
          ],
        }),
      ),
    ).toBeUndefined()
    expect(sheetRequest('연필 12개, 파란 펜 0개로 새 엑셀을 만들어 줘')?.items).toEqual([
      ['연필', 12],
      ['파란 펜', 0],
    ])
    expect(
      sheetRequest('연필 12개, 파란 펜 0개를 항목과 개수 2열로 구성한 엑셀 시트를 작성해 주세요')
        ?.items,
    ).toEqual([
      ['연필', 12],
      ['파란 펜', 0],
    ])
  })

  it('preserves labels that start with Korean currency or scale syllables', () => {
    expect(
      sheetRequest('엑셀을 만들어 줘. 우유 3000 원두 5000 만두 7000 천막 9000')?.items,
    ).toEqual([
      ['우유', 3000],
      ['원두', 5000],
      ['만두', 7000],
      ['천막', 9000],
    ])
  })

  it('leaves mixed currencies and amounts beyond sheet precision to the agent', () => {
    for (const prompt of [
      'Make a spreadsheet: food $300, transit ₩100 and a total',
      '엑셀을 만들어 줘. 식비 $300, 교통비 10만원 합계',
      '엑셀을 만들어 줘. 과자 $5원, 우유 $3원',
      '엑셀을 만들어 줘. 양말 1,234,567,890,123,456원, 장갑 500원',
      'Make a spreadsheet: food 999999999999999, transit 2 and a total',
      '우유 1000000000000001개, 빵 2개로 엑셀을 만들어 줘',
    ])
      expect(sheetRequest(prompt), prompt).toBeUndefined()
  })

  it('leaves edits, styling and multi-document work to the agent', () => {
    for (const prompt of [
      '사과 3개, 배 2개를 품목과 수량 두 열로 정리한 새 스프레드시트를 만들어 줘. 차트도 그려줘.',
      '사과 3개, 배 2개를 제외하고 스프레드시트를 만들어 줘',
      '사과 3개, 배 2원으로 새 스프레드시트를 만들어 줘',
      '사과 3개, 배 -2개로 새 엑셀을 만들어 줘',
      '사과 3개, 배 9007199254740992개를 엑셀 시트를 만들어 줘',
      'Edit a spreadsheet: Food 300 Transit 100',
      text + ' and a report',
      text + ' in bold',
      text + ' using data.xlsx',
      text + ' and a chart',
      'Create a spreadsheet',
      'Make a spreadsheet: food 1.5, transit 3',
    ]) {
      expect(sheetRequest(prompt)).toBeUndefined()
    }
  })

  it('refuses invented data, unsupported fields and executable labels', () => {
    for (const patch of [
      { items: [['Food', 300]] },
      {
        items: [
          ['Food', 100],
          ['Transit', 300],
        ],
      },
      {
        items: [
          ['Transit', 300],
          ['Food', 100],
        ],
      },
      {
        items: [
          ['Other', 300],
          ['Transit', 100],
        ],
      },
      { headers: ['=NOW()', 'Amount'] },
      { total: null },
      { format: { bold: true } },
      { title: '../other' },
    ]) {
      expect(
        checkedSheetDraft(sheetRequest(text)!, JSON.stringify({ ...data, ...patch })),
      ).toBeUndefined()
    }
    expect(checkedSheetDraft(sheetRequest(text)!, '{')).toBeUndefined()
  })
})
