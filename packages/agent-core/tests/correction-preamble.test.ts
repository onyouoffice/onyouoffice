import { describe, expect, it } from 'vitest'
import { stripCorrectionPreamble } from '../src/loop'

describe('stripCorrectionPreamble', () => {
  it('drops leading sentences that only announce the fix', () => {
    expect(
      stripCorrectionPreamble(
        "I've removed the citation. Here is the answer again. The plan is due Friday.",
      ),
    ).toBe('The plan is due Friday.')
    expect(stripCorrectionPreamble('I have dropped the file path.\n\n## Summary\n- one')).toBe(
      '## Summary\n- one',
    )
    expect(stripCorrectionPreamble('Here is the corrected answer again. Done.')).toBe('Done.')
    expect(stripCorrectionPreamble('I took out nothing. Fine.')).toBe('I took out nothing. Fine.')
  })

  it('leaves answers that do not start with such a remark', () => {
    const answer = 'The report says I have removed nothing. Here is the answer again.'
    expect(stripCorrectionPreamble(answer)).toBe(answer)
  })

  it('keeps a reply that is nothing but the remark instead of going blank', () => {
    expect(stripCorrectionPreamble("I've removed the citation.")).toBe("I've removed the citation.")
  })
})
