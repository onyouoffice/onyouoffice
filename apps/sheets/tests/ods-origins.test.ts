import { describe, expect, it } from 'vitest'
import { odsOriginFor, rememberOdsOrigin } from '../src/main/ods-origins'

describe('ods origins', () => {
  it('keys the original by the session file, so same-named imports never share it', () => {
    // Report.ods and Report.xls from one folder both suggest Report.xlsx
    rememberOdsOrigin('/tmp/imports/aaa/Report.xlsx', '/docs/Report.ods')
    expect(odsOriginFor('/tmp/imports/aaa/Report.xlsx')).toBe('/docs/Report.ods')
    expect(odsOriginFor('/tmp/imports/bbb/Report.xlsx')).toBeUndefined()
    expect(odsOriginFor('/docs/Report.xlsx')).toBeUndefined()
  })

  it('saves a template original as a document beside it', () => {
    rememberOdsOrigin('/tmp/imports/ccc/Budget.xlsx', '/docs/Budget.ots')
    expect(odsOriginFor('/tmp/imports/ccc/Budget.xlsx')).toBe('/docs/Budget.ods')
  })
})
