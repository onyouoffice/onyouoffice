import { describe, expect, it } from 'vitest'

import {
  OSS_CATALOG_PLUGIN_ID,
  assertPermissiveCatalog,
  createOssCatalogPlugin,
} from '../../src/skills-engine/oss-catalog'
import { parseSkillMd, serializeSkillMd } from '../../src/skills-engine/manifest'
import { PERMISSIVE_LICENSES } from '../../src/skills-engine/types'

describe('open-source catalog', () => {
  const plugin = createOssCatalogPlugin()

  it('ships the two flagship skills in the open-source category', () => {
    expect(plugin.id).toBe(OSS_CATALOG_PLUGIN_ID)
    expect(plugin.scope).toBe('open-source')
    const byId = Object.fromEntries(plugin.skills.map((s) => [s.id, s]))
    expect(byId['oss-pptx-builder']).toMatchObject({
      scope: 'open-source',
      targetEditors: ['slides', 'chat'],
      slashCommand: 'deck',
      openSource: { license: 'MIT', engine: 'pptxgenjs' },
    })
    expect(byId['oss-pdf-editor']).toMatchObject({
      scope: 'open-source',
      targetEditors: ['pdf', 'chat'],
      slashCommand: 'pdf-edit',
      openSource: { license: 'MIT', engine: 'libpdf' },
    })
  })

  it('credits the intended upstreams, all MIT or Apache-2.0, all on https', () => {
    const names = (id: string) =>
      plugin.skills
        .find((s) => s.id === id)
        ?.openSource?.upstreams.map((u) => `${u.name}:${u.license}`)
    expect(names('oss-pptx-builder')).toEqual([
      'PptxGenJS:MIT',
      'Marp Core:MIT',
      'Presenton:Apache-2.0',
    ])
    expect(names('oss-pdf-editor')).toEqual(['LibPDF:MIT', 'pdfcpu:Apache-2.0', 'qpdf:Apache-2.0'])
    for (const s of plugin.skills) {
      expect(PERMISSIVE_LICENSES).toContain(s.openSource?.license)
      for (const u of s.openSource?.upstreams ?? []) {
        expect(PERMISSIVE_LICENSES).toContain(u.license)
        expect(u.repo).toMatch(/^https:\/\/github\.com\//)
      }
    }
  })

  it('names the product and takes the user request through the placeholder', () => {
    for (const s of plugin.skills) {
      expect(s.promptTemplate).toContain('Onyou Office')
      expect(s.promptTemplate).toContain('{{input}}')
    }
  })

  it('round-trips every catalog skill through SKILL.md', () => {
    for (const s of plugin.skills) {
      const res = parseSkillMd(serializeSkillMd(s))
      expect(res.ok && res.value).toEqual(s)
    }
  })

  it('returns a fresh copy each time', () => {
    const a = createOssCatalogPlugin()
    a.skills[0]!.name = 'changed'
    expect(createOssCatalogPlugin().skills[0]?.name).not.toBe('changed')
  })

  describe('license guard', () => {
    const withUpstreamLicense = (license: string) => {
      const p = createOssCatalogPlugin()
      ;(p.skills[0]!.openSource!.upstreams[1] as { license: string }).license = license
      return p
    }
    const withSkillLicense = (license: string) => {
      const p = createOssCatalogPlugin()
      ;(p.skills[1]!.openSource as { license: string }).license = license
      return p
    }

    it.each([
      'AGPL-3.0-only',
      'GPL-3.0-or-later',
      'LGPL-2.1',
      'MPL-2.0',
      'SSPL-1.0',
      'proprietary',
      '',
    ])('refuses %s anywhere in the catalog', (license) => {
      expect(() => assertPermissiveCatalog(withUpstreamLicense(license))).toThrow(
        /upstreams\[1\]\.license/,
      )
      expect(() => assertPermissiveCatalog(withSkillLicense(license))).toThrow(
        /openSource\.license/,
      )
    })

    it('refuses non-open-source skills and missing provenance', () => {
      const p = createOssCatalogPlugin()
      p.skills[0]!.scope = 'built-in'
      delete p.skills[0]!.openSource
      expect(() => assertPermissiveCatalog(p)).toThrow(/not an open-source skill/)
      const q = createOssCatalogPlugin()
      q.skills[0]!.openSource!.upstreams = []
      expect(() => assertPermissiveCatalog(q)).toThrow(/at least one upstream/)
    })
  })
})
