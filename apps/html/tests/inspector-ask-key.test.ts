import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { EDITOR_AI_ENTRIES_ENABLED } from '@genoffice/ui/features'
import { buildParseMap } from '../src/renderer/document/parse-map'
import { instrumentForPreview } from '../src/renderer/preview/instrument'

/**
 * Cmd/Ctrl+K in the preview frame asks the editor AI about the selected
 * element, an editor AI entry (EDITOR_AI_ENTRIES_ENABLED). Off, the frame
 * leaves the key alone; Bold and Italic keep their keys either way.
 */
const inspectorSource = readFileSync(
  join(__dirname, '../src/renderer/preview/inspector.js'),
  'utf8',
)

function frameWithSelection() {
  const src = '<html><body><p>Hello</p></body></html>'
  const map = buildParseMap(src, 1)
  const sent: { type: string; command?: string }[] = []
  const dom = new JSDOM(instrumentForPreview(src, map, inspectorSource), {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.postMessage = ((msg: { type: string; command?: string }) => {
        sent.push(msg)
      }) as typeof window.postMessage
      window.HTMLElement.prototype.scrollIntoView = () => {}
    },
  })
  const { window } = dom
  const p = map.elements.find((e) => e.tag === 'p')!
  window.dispatchEvent(
    new window.MessageEvent('message', { data: { type: 'gx:select', sid: p.sid } }),
  )
  const press = (key: string) => {
    const e = new window.KeyboardEvent('keydown', {
      key,
      // the frame's command key: Ctrl here, jsdom not being a Mac (⌘ on the Mac)
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    window.document.body.dispatchEvent(e)
    return e.defaultPrevented
  }
  const commands = () => sent.filter((m) => m.type === 'gx:keyCommand').map((m) => m.command)
  return { press, commands }
}

describe('the preview frame keys', () => {
  it('Cmd+K goes with the editor AI entries', () => {
    const frame = frameWithSelection()
    expect(frame.press('k')).toBe(EDITOR_AI_ENTRIES_ENABLED)
    expect(frame.commands()).toEqual(EDITOR_AI_ENTRIES_ENABLED ? ['askAi'] : [])
  })

  it('Bold and Italic keep their keys', () => {
    const frame = frameWithSelection()
    expect(frame.press('b')).toBe(true)
    expect(frame.press('i')).toBe(true)
    expect(frame.commands()).toEqual(['bold', 'italic'])
  })
})
