import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bundleCli } from '../build.mjs'
import { licenseText } from '../../../tools/license-text.mjs'
import { privatePattern } from './private-tokens.mjs'

const cli = fileURLToPath(new URL('..', import.meta.url))
const repo = resolve(cli, '../..')
const output = join(cli, 'dist/npm')
const bundle = 'dist/onyouoffice.cjs'
const skill = 'skills/onyouoffice/SKILL.md'
const notices = 'THIRD-PARTY-NOTICES.txt'
const licenseFiles = [
  'LICENSE',
  'LICENSE-APACHE',
  'LICENSE-UNICODE.txt',
  'LICENSE-WORDNET.txt',
  'NOTICE',
]
const repositoryUrl = 'https://github.com/onyouoffice/onyouoffice'
const registryBaseUrl = 'https://registry.npmjs.org'
const runtimePackages = ['@embedpdf/pdfium', '@rhwp/core', 'jsdom']

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function createPublishManifest() {
  const { version } = readJson(join(cli, 'package.json'))
  return {
    name: 'onyouoffice',
    version,
    description:
      'Create, edit, and convert Office documents with the Onyou Office CLI and MCP server.',
    license: 'AGPL-3.0-only',
    bin: { onyouoffice: bundle },
    files: [bundle, skill, 'README.md', 'server.json', ...licenseFiles, notices],
    mcpName: 'io.github.onyouoffice/onyouoffice',
    repository: { type: 'git', url: `git+${repositoryUrl}.git`, directory: 'packages/cli' },
    homepage: 'https://onyouoffice.com',
    engines: { node: '^22.12.0 || >=24.0.0' },
    keywords: ['mcp', 'model-context-protocol', 'cli', 'office', 'docx', 'xlsx', 'pptx', 'pdf'],
    dependencies: Object.fromEntries(
      runtimePackages.map((name) => [
        name,
        readJson(join(repo, 'node_modules', name, 'package.json')).version,
      ]),
    ),
    publishConfig: { access: 'public', registry: registryBaseUrl },
  }
}

export function createServerManifest(manifest) {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
    name: manifest.mcpName,
    title: 'Onyou Office',
    description: manifest.description,
    version: manifest.version,
    repository: { url: repositoryUrl, source: 'github' },
    websiteUrl: manifest.homepage,
    packages: [
      {
        registryType: 'npm',
        registryBaseUrl,
        identifier: manifest.name,
        version: manifest.version,
        runtimeHint: 'npx',
        transport: { type: 'stdio' },
        packageArguments: [{ type: 'positional', value: 'mcp' }],
      },
    ],
  }
}

function bundledNotices(inputs) {
  const packageDirs = new Set()
  for (const input of Object.keys(inputs)) {
    const path = input.split('\\').join('/')
    const marker = '/node_modules/'
    const offset = path.lastIndexOf(marker)
    if (offset === -1) continue
    const after = offset + marker.length
    const [first, second] = path.slice(after).split('/')
    const name = first.startsWith('@') ? `${first}/${second}` : first
    packageDirs.add(resolve(cli, path.slice(0, after), name))
  }
  const entries = [...packageDirs]
    .map((dir) => {
      const { name, version, license } = readJson(join(dir, 'package.json'))
      const text = licenseText(name, dir)
      return [`${name}@${version} (${license ?? 'see license text'})`, text]
        .filter(Boolean)
        .join('\n')
    })
    .sort()
  const extra = ['hyphen-patterns.txt', 'rhwp-core.txt'].map((name) =>
    readFileSync(join(repo, 'tools/notices', name), 'utf8').trim(),
  )
  return ['Third-party notices for the Onyou Office CLI', ...new Set(entries), ...extra, ''].join(
    '\n\n',
  )
}

function writePublicJson(path, contents) {
  const json = `${JSON.stringify(contents, null, 2)}\n`
  if (privatePattern('\\.local').test(json))
    throw new Error('Private metadata in npm staging manifest')
  writeFileSync(path, json)
}

async function prepareNpmPack(args) {
  if (args.length > 1 || (args.length === 1 && args[0] !== '--dry-run')) {
    throw new Error('Usage: npm run pack:npm -w @genoffice/cli -- [--dry-run]')
  }
  const dryRun = args[0] === '--dry-run'
  mkdirSync(output, { recursive: true })
  const staging = mkdtempSync(join(output, 'stage-'))
  try {
    const manifest = createPublishManifest()
    const outfile = join(staging, bundle)
    const { inputs } = await bundleCli({ outfile, npm: true })
    const code = readFileSync(outfile, 'utf8')
    if (
      privatePattern('[/\\\\]\\.local[/\\\\]worktrees[/\\\\]').test(code) ||
      code.includes(repo)
    ) {
      throw new Error('Private path or identifier in npm bundle')
    }
    chmodSync(outfile, 0o755)
    writePublicJson(join(staging, 'package.json'), manifest)
    writePublicJson(join(staging, 'server.json'), createServerManifest(manifest))
    writeFileSync(join(staging, notices), bundledNotices(inputs))
    mkdirSync(dirname(join(staging, skill)), { recursive: true })
    copyFileSync(join(repo, skill), join(staging, skill))
    copyFileSync(join(cli, 'README.npm.md'), join(staging, 'README.md'))
    for (const name of licenseFiles) {
      const dir = name.startsWith('LICENSE-') ? join(repo, 'third-party/licenses') : repo
      copyFileSync(join(dir, name), join(staging, name))
    }

    const npmEntry = process.env.npm_execpath
    const command = npmEntry ? process.execPath : 'npm'
    const packArgs = ['pack', '.', '--ignore-scripts', '--workspaces=false', '--json']
    if (dryRun) packArgs.push('--dry-run')
    const report = execFileSync(command, npmEntry ? [npmEntry, ...packArgs] : packArgs, {
      cwd: staging,
      encoding: 'utf8',
      env: { ...process.env, npm_config_cache: join(staging, '.npm-cache') },
      shell: !npmEntry && process.platform === 'win32',
    })
    if (!dryRun) {
      const filename = `${manifest.name}-${manifest.version}.tgz`
      renameSync(join(staging, filename), join(output, filename))
      renameSync(join(staging, 'server.json'), join(output, 'server.json'))
    }
    process.stdout.write(report)
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await prepareNpmPack(process.argv.slice(2))
}
