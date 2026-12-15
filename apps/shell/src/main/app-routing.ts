import { basename, extname } from 'node:path'
import { VISIO_RE } from '../../../whiteboard/src/shared/visio'

export * from '../shared/app-routing'

// an imported Visio drawing is not the tab's own file, so its extension stays out of the title
export function fileTitle(path: string): string {
  return VISIO_RE.test(path) ? basename(path, extname(path)) : basename(path)
}
