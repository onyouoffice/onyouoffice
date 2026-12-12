import { dirname, join } from 'node:path'
import { installCliLink } from '../install'
import type { CommandDef } from '../registry'
import { npmPackageDir, packagedResourcesDir, repoRoot } from '../resources'
import { CliError, EXIT } from '../result'

/** The desktop launcher, npm entry point, or checkout launcher. */
export function launcherPath(): string | null {
  const packaged = packagedResourcesDir()
  if (packaged)
    return join(packaged, 'cli', process.platform === 'win32' ? 'onyouoffice.cmd' : 'onyouoffice')
  const npm = npmPackageDir()
  if (npm) return join(npm, 'dist', 'onyouoffice.cjs')
  const root = repoRoot()
  return root ? join(root, 'packages', 'cli', 'bin', 'onyouoffice') : null
}

export const installCommand: CommandDef = {
  name: 'install-cli',
  summary:
    'Put onyouoffice on the PATH (symlink into /usr/local/bin or ~/.local/bin, or the user PATH on Windows).',
  usage: 'install-cli',
  async run() {
    if (npmPackageDir())
      throw new CliError(EXIT.usage, 'use npm install -g onyouoffice to put the npm CLI on PATH')
    const launcher = launcherPath()
    if (!launcher) throw new CliError(EXIT.app, 'cannot locate the onyouoffice launcher')
    const r = installCliLink({ launcher })
    const detail = {
      status: r.status,
      launcher,
      ...(r.location ? { location: r.location } : {}),
      ...(r.pathHint ? { pathHint: r.pathHint } : {}),
    }
    const onPath = (verb: string) =>
      r.pathHint
        ? `onyouoffice is ${verb} linked at ${r.location}, but ${dirname(r.location ?? '')} is not on your PATH; add it with: ${r.pathHint}`
        : `onyouoffice is ${verb} on the PATH (${r.location})`
    switch (r.status) {
      case 'linked':
        return { summary: onPath('now'), detail }
      case 'present':
        return { summary: onPath('already'), detail }
      case 'occupied':
        throw new CliError(EXIT.app, `${r.location} is another program; not replacing it`, {
          ...detail,
          manual: r.manual,
        })
      case 'unwritable':
        throw new CliError(EXIT.app, `${r.location} is not writable; run the manual command`, {
          ...detail,
          manual: r.manual,
        })
      default:
        throw new CliError(EXIT.app, `PATH setup is not supported on ${process.platform}`, detail)
    }
  },
}
