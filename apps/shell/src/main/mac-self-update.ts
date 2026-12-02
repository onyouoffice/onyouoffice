import { execFile } from 'node:child_process'

/**
 * Can this macOS build install an update by itself? Squirrel.Mac only accepts a new
 * version whose signature satisfies the running app's designated requirement. An ad hoc
 * signature (the unsigned 1.0 builds) pins that requirement to the exact binary hash, so
 * every update is rejected after the whole zip has been downloaded. Such a build should
 * point the user to the download instead.
 *
 * `output` is what `codesign -dv` printed (it writes to stderr).
 */
export function codesignAllowsSelfUpdate(output: string): boolean {
  if (/^Signature=adhoc$/m.test(output)) return false
  if (/not signed at all/.test(output)) return false
  return true
}

/** Ask codesign about the running executable; an unanswered question keeps self-update on. */
export function macCanSelfUpdate(executable: string): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(
      '/usr/bin/codesign',
      ['-dv', executable],
      { timeout: 10_000 },
      (error, stdout, stderr) => {
        const output = `${String(stdout)}\n${String(stderr)}`
        // codesign exits non-zero for an unsigned binary and says so; other failures
        // (no codesign, a timeout) say nothing and leave the updater as it was
        if (error && !/not signed at all/.test(output)) {
          resolve(true)
          return
        }
        resolve(codesignAllowsSelfUpdate(output))
      },
    )
  })
}
