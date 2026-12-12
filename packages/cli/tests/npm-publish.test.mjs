import { describe, expect, it } from 'vitest'
import workspace from '../package.json' with { type: 'json' }
import { createPublishManifest, createServerManifest } from '../scripts/prepare-npm-pack.mjs'
import { privatePattern, privateTokens } from '../scripts/private-tokens.mjs'

describe('npm publish metadata', () => {
  const manifest = createPublishManifest()
  const server = createServerManifest(manifest)

  it('generates a public manifest without private identifiers or workspace dependencies', () => {
    expect(workspace).toMatchObject({ name: '@genoffice/cli', private: true })
    expect(manifest).toMatchObject({
      name: 'onyouoffice',
      version: workspace.version,
      license: 'AGPL-3.0-only',
      bin: { onyouoffice: 'dist/onyouoffice.cjs' },
      mcpName: 'io.github.onyouoffice/onyouoffice',
      repository: {
        type: 'git',
        url: 'git+https://github.com/onyouoffice/onyouoffice.git',
        directory: 'packages/cli',
      },
      homepage: 'https://onyouoffice.com',
      engines: { node: '^22.12.0 || >=24.0.0' },
      publishConfig: { access: 'public', registry: 'https://registry.npmjs.org' },
    })
    expect(JSON.stringify(manifest)).not.toMatch(privatePattern('\\.local'))
    expect(JSON.stringify(manifest)).not.toMatch(/@genoffice\/|workspace:|file:/i)
    for (const key of ['private', 'scripts', 'devDependencies', 'exports']) {
      expect(manifest).not.toHaveProperty(key)
    }
    expect(Object.keys(manifest.dependencies)).toEqual(['@embedpdf/pdfium', '@rhwp/core', 'jsdom'])
    expect(manifest.files).toEqual([
      manifest.bin.onyouoffice,
      'skills/onyouoffice/SKILL.md',
      'README.md',
      'server.json',
      'LICENSE',
      'LICENSE-APACHE',
      'LICENSE-UNICODE.txt',
      'LICENSE-WORDNET.txt',
      'NOTICE',
      'THIRD-PARTY-NOTICES.txt',
    ])
  })

  it('keeps blocking the private identifiers in any case and inside longer words', () => {
    const [token] = privateTokens()
    const pattern = privatePattern('\\.local')
    const capital = token[0].toUpperCase() + token.slice(1)
    for (const text of [token, token.toUpperCase(), capital, `${token}-org`, '/a/.local/b']) {
      expect(pattern.test(text)).toBe(true)
    }
    expect(pattern.test('onyouoffice')).toBe(false)
  })

  it('uses the same package, version, and MCP name in server.json', () => {
    expect(JSON.stringify(server)).not.toMatch(privatePattern('\\.local'))
    expect(server.name).toBe(manifest.mcpName)
    expect(server.version).toBe(manifest.version)
    expect(server.packages).toEqual([
      {
        registryType: 'npm',
        registryBaseUrl: manifest.publishConfig.registry,
        identifier: manifest.name,
        version: manifest.version,
        runtimeHint: 'npx',
        transport: { type: 'stdio' },
        packageArguments: [{ type: 'positional', value: 'mcp' }],
      },
    ])
  })
})
