import { describe, expect, it } from 'vitest'
import { codesignAllowsSelfUpdate } from '../src/main/mac-self-update'

describe('codesignAllowsSelfUpdate', () => {
  it('refuses ad hoc and unsigned builds', () => {
    expect(
      codesignAllowsSelfUpdate(
        'Executable=/Applications/Onyou Office.app/Contents/MacOS/Onyou Office\nSignature=adhoc\nTeamIdentifier=not set\n',
      ),
    ).toBe(false)
    expect(codesignAllowsSelfUpdate('/x/Onyou Office: code object is not signed at all\n')).toBe(
      false,
    )
  })

  it('allows a Developer ID signed build', () => {
    expect(
      codesignAllowsSelfUpdate(
        'Executable=/x\nAuthority=Developer ID Application: Example (ABCDE12345)\nTeamIdentifier=ABCDE12345\n',
      ),
    ).toBe(true)
  })
})
