import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isGenofficeLauncher, mcpSnippet, readMcpEntry, writeMcpEntry } from '../src/agent-mcp'
import {
  mcpLaunch,
  mcpLaunchFromLauncher,
  withCompactSchemas,
  type McpLaunch,
} from '../src/mcp-launch'
import { tempDir } from './helpers'

const WIN_DIR = 'C:\\Users\\Jane Doe\\AppData\\Local\\Programs\\Onyou Office\\resources\\cli'
const WIN_APP: McpLaunch = {
  command: `${WIN_DIR}\\..\\..\\OnyouOffice.exe`,
  args: [`${WIN_DIR}\\onyouoffice.cjs`, 'mcp'],
  env: { ELECTRON_RUN_AS_NODE: '1' },
}

describe('mcp launch entry', () => {
  it('is the absolute launcher on macOS and Linux', () => {
    expect(
      mcpLaunchFromLauncher('/Applications/OnyouOffice.app/Contents/Resources/cli/onyouoffice'),
    ).toEqual({
      command: '/Applications/OnyouOffice.app/Contents/Resources/cli/onyouoffice',
      args: ['mcp'],
    })
  })

  it('uses the absolute launcher while the linked dir is still off the PATH (genoffice#1019)', () => {
    const launcherDir = '/Applications/OnyouOffice.app/Contents/Resources/cli'
    expect(mcpLaunch({ status: 'present', launcherDir })).toEqual({
      command: 'onyouoffice',
      args: ['mcp'],
    })
    expect(
      mcpLaunch({
        status: 'present',
        launcherDir,
        pathHint: 'export PATH="$HOME/.local/bin:$PATH"',
      }),
    ).toEqual({ command: `${launcherDir}/onyouoffice`, args: ['mcp'] })
  })

  it('runs the packaged Windows app as Node on the bundle, exactly as the app snippet does', () => {
    const exists = (p: string) => p === `${WIN_DIR}\\..\\..\\OnyouOffice.exe`
    const fromCli = mcpLaunchFromLauncher(`${WIN_DIR}\\onyouoffice.cmd`, { exists })
    expect(fromCli).toEqual(WIN_APP)
    expect(fromCli).toEqual(mcpLaunch({ status: 'missing', launcherDir: WIN_DIR }))
    expect(fromCli).toEqual(mcpLaunch({ status: 'present', launcherDir: WIN_DIR }))
  })

  it('runs a Windows checkout on the system node with the built bundle', () => {
    const dir = 'D:\\src\\onyouoffice\\packages\\cli\\bin'
    expect(mcpLaunchFromLauncher(`${dir}\\onyouoffice`, { exists: () => false })).toEqual({
      command: 'node',
      args: [`${dir}\\..\\dist\\onyouoffice.cjs`, 'mcp'],
    })
    expect(
      mcpLaunchFromLauncher('/mnt/src/packages/cli/bin/onyouoffice', {
        platform: 'win32',
        exists: (p) => p.endsWith('/bin/onyouoffice.cjs'),
      }),
    ).toEqual({ command: 'node', args: ['/mnt/src/packages/cli/bin/onyouoffice.cjs', 'mcp'] })
  })

  it('recognises every launcher shape as ours', () => {
    expect(isGenofficeLauncher('/opt/Onyou Office/resources/cli/onyouoffice')).toBe(true)
    expect(isGenofficeLauncher('C:\\Onyou Office\\resources\\cli\\onyouoffice.cmd')).toBe(true)
    expect(isGenofficeLauncher('C:\\Program Files\\Onyou Office\\OnyouOffice.exe')).toBe(true)
    expect(isGenofficeLauncher(WIN_APP.command, WIN_APP.args)).toBe(true)
    expect(
      isGenofficeLauncher('node', ['C:\\src\\packages\\cli\\dist\\onyouoffice.cjs', 'mcp']),
    ).toBe(true)
    expect(isGenofficeLauncher('npx', ['-y', 'other-mcp'])).toBe(false)
    expect(isGenofficeLauncher(null)).toBe(false)
  })

  it('runs the npm entry point with Node on Windows', () => {
    const bundle = 'C:\\npm\\node_modules\\onyouoffice\\dist\\onyouoffice.cjs'
    const launch = mcpLaunchFromLauncher(bundle, { platform: 'win32' })
    expect(launch).toEqual({ command: 'node', args: [bundle, 'mcp'] })
    expect(isGenofficeLauncher(launch.command, launch.args)).toBe(true)
  })

  it('carries env in every config format', () => {
    const home = tempDir()
    for (const d of ['.cursor', '.gemini', '.copilot', '.codex', 'opencode'])
      mkdirSync(join(home, d))
    const cursor = join(home, '.cursor', 'mcp.json')
    writeMcpEntry('cursor', cursor, WIN_APP)
    expect(JSON.parse(readFileSync(cursor, 'utf-8')).mcpServers.onyouoffice).toEqual({
      type: 'stdio',
      ...WIN_APP,
    })
    const gemini = join(home, '.gemini', 'settings.json')
    writeMcpEntry('gemini', gemini, WIN_APP)
    expect(JSON.parse(readFileSync(gemini, 'utf-8')).mcpServers.onyouoffice).toEqual(WIN_APP)
    const copilot = join(home, '.copilot', 'mcp-config.json')
    writeMcpEntry('copilot', copilot, WIN_APP)
    expect(JSON.parse(readFileSync(copilot, 'utf-8')).mcpServers.onyouoffice).toEqual({
      type: 'local',
      ...WIN_APP,
      tools: ['*'],
    })
    const opencode = join(home, 'opencode', 'opencode.json')
    writeMcpEntry('opencode', opencode, WIN_APP)
    expect(JSON.parse(readFileSync(opencode, 'utf-8')).mcp.onyouoffice).toEqual({
      type: 'local',
      command: [WIN_APP.command, ...WIN_APP.args],
      enabled: true,
      environment: WIN_APP.env,
    })
    const codex = join(home, '.codex', 'config.toml')
    writeFileSync(codex, '[mcp_servers.other]\ncommand = "npx"\n')
    writeMcpEntry('codex', codex, WIN_APP)
    expect(readFileSync(codex, 'utf-8')).toBe(
      '[mcp_servers.other]\ncommand = "npx"\n\n' +
        `[mcp_servers.onyouoffice]\ncommand = ${JSON.stringify(WIN_APP.command)}\nargs = ${JSON.stringify(WIN_APP.args)}\n\n` +
        '[mcp_servers.onyouoffice.env]\nELECTRON_RUN_AS_NODE = "1"\n',
    )
    for (const [id, file] of [
      ['cursor', cursor],
      ['gemini', gemini],
      ['copilot', copilot],
      ['opencode', opencode],
      ['codex', codex],
    ] as const) {
      expect(readMcpEntry(id, file, WIN_APP).status, id).toBe('registered')
      expect(
        readMcpEntry(id, file, { command: '/elsewhere/cli/onyouoffice', args: ['mcp'] }).status,
        id,
      ).toBe('stale')
    }
    expect(mcpSnippet('codex', WIN_APP)).toContain('[mcp_servers.onyouoffice.env]')
  })

  it('recognises an entry that asks for compact schemas as registered, not stale', () => {
    const home = tempDir()
    const compact = withCompactSchemas(WIN_APP)
    expect(compact.env).toEqual({
      ELECTRON_RUN_AS_NODE: '1',
      GENOFFICE_MCP_COMPACT_SCHEMAS: '1',
    })
    const exists = (p: string) => p === `${WIN_DIR}\\..\\..\\OnyouOffice.exe`
    expect(
      mcpLaunch({ status: 'present', launcherDir: WIN_DIR }, { compactSchemas: true }),
    ).toEqual(compact)
    expect(
      mcpLaunchFromLauncher(`${WIN_DIR}\\onyouoffice.cmd`, { exists, compactSchemas: true }),
    ).toEqual(compact)
    expect(
      mcpLaunchFromLauncher('/Applications/OnyouOffice.app/Contents/Resources/cli/onyouoffice', {
        compactSchemas: true,
      }),
    ).toEqual({
      command: '/Applications/OnyouOffice.app/Contents/Resources/cli/onyouoffice',
      args: ['mcp'],
      env: { GENOFFICE_MCP_COMPACT_SCHEMAS: '1' },
    })

    const cursor = join(home, 'mcp.json')
    writeMcpEntry('cursor', cursor, compact)
    expect(readMcpEntry('cursor', cursor, WIN_APP)).toEqual({
      status: 'registered',
      command: compact.command,
      compactSchemas: true,
    })
    // the plain form is registered without the flag
    writeMcpEntry('cursor', cursor, WIN_APP)
    expect(readMcpEntry('cursor', cursor, WIN_APP)).toEqual({
      status: 'registered',
      command: WIN_APP.command,
    })

    const dsh = join(home, 'cordis.patch.yml')
    writeMcpEntry('dsh', dsh, compact)
    expect(readFileSync(dsh, 'utf-8')).toContain("GENOFFICE_MCP_COMPACT_SCHEMAS: '1'")
    expect(readMcpEntry('dsh', dsh, WIN_APP)).toMatchObject({
      status: 'registered',
      compactSchemas: true,
    })

    const codex = join(home, 'config.toml')
    writeMcpEntry('codex', codex, compact)
    expect(readFileSync(codex, 'utf-8')).toContain('GENOFFICE_MCP_COMPACT_SCHEMAS = "1"')
    expect(readMcpEntry('codex', codex, WIN_APP)).toMatchObject({
      status: 'registered',
      compactSchemas: true,
    })
  })

  it('treats the app snippet entry (OnyouOffice.exe on onyouoffice.cjs) as ours, not occupied', () => {
    const home = tempDir()
    const file = join(home, 'mcp.json')
    writeFileSync(file, JSON.stringify({ mcpServers: { onyouoffice: WIN_APP } }))
    const posix = { command: '/opt/Onyou Office/resources/cli/onyouoffice', args: ['mcp'] }
    expect(readMcpEntry('cursor', file, posix)).toEqual({
      status: 'stale',
      command: WIN_APP.command,
    })
    writeFileSync(
      file,
      JSON.stringify({
        mcpServers: {
          onyouoffice: { command: 'node', args: ['/src/dist/onyouoffice.cjs', 'mcp'] },
        },
      }),
    )
    expect(readMcpEntry('cursor', file, posix).status).toBe('stale')
    const toml = join(home, 'config.toml')
    writeFileSync(
      toml,
      `[mcp_servers.onyouoffice]\ncommand = ${JSON.stringify(WIN_APP.command)}\nargs = ${JSON.stringify(WIN_APP.args)}\n[mcp_servers.onyouoffice.env]\nELECTRON_RUN_AS_NODE = "1"\n`,
    )
    expect(readMcpEntry('codex', toml, posix).status).toBe('stale')
    expect(readMcpEntry('codex', toml, WIN_APP).status).toBe('registered')
  })
})
