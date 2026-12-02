import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { UPSTREAM_CLOUD_ENABLED } from '@genoffice/i18n'

it('documents the disabled analytics policy for the application', () => {
  const privacy = readFileSync(join(__dirname, '../../../PRIVACY.md'), 'utf8')
  expect(UPSTREAM_CLOUD_ENABLED).toBe(false)
  expect(privacy).toMatch(/Onyou Office disables the upstream usage analytics/)
})
