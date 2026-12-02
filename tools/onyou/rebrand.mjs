import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const identity = JSON.parse(readFileSync(join(root, 'packages/i18n/src/product-identity.json')))
const { name, fileName, command, appId, repository, website, contact } = identity
const changed = []

function update(path, transform) {
  const fullPath = join(root, path)
  const original = readFileSync(fullPath, 'utf8')
  const result = transform(original)
  if (result === original) return
  changed.push(path)
  if (!process.argv.includes('--check')) writeFileSync(fullPath, result)
}

function json(path, transform) {
  update(path, (content) => {
    const value = JSON.parse(content)
    transform(value)
    return `${JSON.stringify(value, null, 2)}\n`
  })
}

function move(from, to) {
  if (from === to || !existsSync(join(root, from))) return
  if (existsSync(join(root, to))) throw new Error(`Cannot move ${from}: ${to} exists`)
  changed.push(`${from} → ${to}`)
  if (!process.argv.includes('--check')) renameSync(join(root, from), join(root, to))
}

const workspaceNames = {
  shell: name,
  docs: `${name} Docs`,
  sheets: `${name} Sheets`,
  slides: `${name} Slides`,
  pdf: `${name} PDF`,
  markdown: `${name} Markdown`,
  html: `${name} HTML`,
}
for (const [app, displayName] of Object.entries(workspaceNames)) {
  json(`apps/${app}/package.json`, (pkg) => {
    pkg.productName = displayName
    pkg.author = name
    if (app === 'shell') {
      pkg.homepage = website
      pkg.description = `Unified ${name} desktop shell`
      for (const platform of ['mac', 'win', 'linux']) {
        const key = `dist:${platform}`
        pkg.scripts[key] = pkg.scripts[key].replace(
          /electron-builder --(mac|win|linux)$/,
          '$& --publish never',
        )
      }
      pkg.desktopName = `${command}.desktop`
    }
    if (pkg.build) {
      pkg.build.productName = displayName
      pkg.build.appId = `${appId}.${app}`
    }
  })
  const renderer = `apps/${app}/src/renderer`
  for (const entry of readdirSync(join(root, renderer))) {
    if (!['index.html', 'pdf-password.html', 'update.html'].includes(entry)) continue
    update(`${renderer}/${entry}`, (source) =>
      source
        .replace(
          /<title>[^<]*<\/title>/,
          `<title>${displayName}${entry === 'update.html' ? ' Update' : ''}</title>`,
        )
        .replace(/(<img [^>]*app-icon\.png" alt=")[^"]*"/, `$1${name}"`),
    )
  }
}

json('package.json', (pkg) => {
  pkg.repository.url = `git+https://github.com/${repository}.git`
})
json('packages/cli/package.json', (pkg) => {
  pkg.description = `The ${name} command line`
  pkg.bin = { [command]: `./bin/${command}` }
})
json('packages/ai-search/package.json', (pkg) => {
  delete pkg.dependencies['@genspark/cli']
})
json('package-lock.json', (lock) => {
  delete lock.packages['packages/ai-search'].dependencies['@genspark/cli']
  for (const path of Object.keys(lock.packages)) {
    if (path === 'node_modules/@genspark/cli' || path.startsWith('node_modules/@genspark/cli/')) {
      delete lock.packages[path]
    }
  }
  lock.packages['packages/cli'].bin = { [command]: `bin/${command}` }
})
for (const extension of ['', '.cmd']) {
  move(`packages/cli/bin/genoffice${extension}`, `packages/cli/bin/${command}${extension}`)
}
move('skills/genoffice', `skills/${command}`)

// These files implement or document the command, launchers and bundled skill.
function commandText(source) {
  return source
    .replace(/(?<=MacOS[/'", ]{1,4})GenOffice\b|\bGenOffice(?=\.(?:app|exe)\b|-Dev)/g, fileName)
    .replace(/(?<![\w.])GenOffice(?![\w])/g, name)
    .replace(/(?<![@\w])genoffice(?![\w]|#\d)/g, command)
}
const commandFiles = [
  'apps/shell/build/linux-after-install.sh',
  'apps/shell/build/linux-after-remove.sh',
  'apps/shell/src/main/cli-link.ts',
  'apps/shell/src/main/integrations-ipc.ts',
  'apps/shell/src/renderer/src/McpServerSection.tsx',
  'packages/cli/src/agent-mcp.ts',
  'packages/cli/src/agent-skills.ts',
  'packages/cli/src/audit.ts',
  'packages/cli/build.mjs',
  'packages/cli/src/cli.ts',
  'packages/cli/src/control.ts',
  'packages/cli/src/result.ts',
  'packages/cli/src/op-errors.ts',
  'packages/cli/src/formats/slide-spec.ts',
  'packages/cli/src/formats/app-export.ts',
  'packages/cli/src/formats/docx-check.ts',
  'packages/cli/src/formats/xlsx-dsl.ts',
  'packages/cli/src/formats/xlsx.ts',
  'packages/cli/src/mcp/tools.ts',
  'packages/cli/src/gui.ts',
  'packages/cli/src/install.ts',
  'packages/cli/src/mcp-launch.ts',
  'packages/cli/src/mcp/http.ts',
  'packages/cli/src/mcp/server.ts',
  'packages/cli/src/registry.ts',
  'packages/cli/src/resources.ts',
  ...readdirSync(join(root, 'packages/cli/src/commands'))
    .filter((path) => path.endsWith('.ts'))
    .map((path) => `packages/cli/src/commands/${path}`),
]
for (const path of commandFiles) {
  if (path === 'packages/cli/src/resources.ts') {
    update(path, (source) =>
      commandText(source).replace(
        `JSON.parse(readFileSync(pkg, 'utf-8')).name === '${command}'`,
        `JSON.parse(readFileSync(pkg, 'utf-8')).name === 'genoffice'`,
      ),
    )
  } else {
    update(path, commandText)
  }
}
for (const extension of ['', '.cmd']) {
  const path = `packages/cli/bin/${command}${extension}`
  if (existsSync(join(root, path))) update(path, commandText)
}
const skill = `skills/${command}/SKILL.md`
if (existsSync(join(root, skill))) update(skill, commandText)

update('NOTICE', (source) => {
  const heading = '\nOnyou Office modifications\n'
  return source.includes(heading)
    ? source
    : `${source.trimEnd()}\n\n${heading.trim()}\n\n${name} adapted this work. See CHANGES.md for the modified files.\nContact: ${contact}\n`
})

if (changed.length) {
  console.log(changed.join('\n'))
  if (process.argv.includes('--check')) process.exitCode = 1
} else {
  console.log('Product identity is current.')
}
