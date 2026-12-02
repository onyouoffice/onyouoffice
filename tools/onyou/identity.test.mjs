import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)

test('the desktop and CLI manifests use the public product identity', () => {
  const shell = require('../../apps/shell/package.json')
  assert.equal(shell.productName, 'Onyou Office')
  assert.equal(shell.desktopName, 'onyouoffice.desktop')
  assert.equal(shell.homepage, 'https://onyouoffice.com')
  assert.equal(require('../../packages/cli/package.json').bin.onyouoffice, './bin/onyouoffice')
})

test('packaging ignores inherited upstream feeds and analytics credentials', () => {
  const env = process.env
  process.env = {
    ...env,
    GENOFFICE_UPDATE_URL: 'https://genoffice.ai',
    GENOFFICE_GA4_MEASUREMENT_ID: 'G-EXAMPLE',
    GENOFFICE_GA4_API_SECRET: 'test-only',
    GENOFFICE_FONT_CDN_URL: 'https://sspark.genspark.ai',
  }
  try {
    const config = require('../../apps/shell/electron-builder.cjs')
    assert.equal(config.appId, 'com.onyouoffice.desktop')
    assert.equal(config.productName, 'Onyou Office')
    assert.deepEqual(config.publish, [
      { provider: 'github', owner: 'onyouoffice', repo: 'onyouoffice' },
    ])
    assert.equal(config.extraMetadata?.genofficeAnalytics, undefined)
    assert.equal(config.extraMetadata?.genofficeFontCdn, undefined)
    assert.doesNotMatch(JSON.stringify(config.extraResources), /@genspark\/cli/)
  } finally {
    process.env = env
  }
})
