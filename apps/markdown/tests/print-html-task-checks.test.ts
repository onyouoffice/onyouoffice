import { describe, expect, it, vi } from 'vitest'

import { buildPrintHtml } from '../src/renderer/export/printHtml'

vi.mock('katex/dist/katex.min.css?inline', () => ({ default: '' }))

/** A task list as the editor renders it: the tick lives in the `checked` property. */
function taskList(states: boolean[]): HTMLElement {
  const root = document.createElement('div')
  root.setAttribute('contenteditable', 'true')
  root.innerHTML =
    '<ul data-type="taskList">' +
    states
      .map(
        (_, i) =>
          `<li data-checked="false"><label contenteditable="false"><input type="checkbox"${
            i === 1 ? ' checked' : ''
          }><span></span></label><div><p>task ${i}</p></div></li>`,
      )
      .join('') +
    '</ul>'
  root.querySelectorAll('input').forEach((box, i) => {
    box.checked = states[i]!
  })
  return root
}

const printedBoxes = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return [...doc.querySelectorAll('input[type="checkbox"]')].map((box) =>
    box.hasAttribute('checked'),
  )
}

describe('buildPrintHtml task boxes', () => {
  it('prints done tasks ticked and open ones empty', () => {
    // task 1 carries a stale `checked` attribute although it was unticked since
    const html = buildPrintHtml(taskList([true, false, true]), 'Tasks')
    expect(printedBoxes(html)).toEqual([true, false, true])
  })

  it('leaves the live editor boxes untouched', () => {
    const root = taskList([true, false])
    buildPrintHtml(root, 'Tasks')
    const boxes = [...root.querySelectorAll('input')]
    expect(boxes.map((b) => b.hasAttribute('checked'))).toEqual([false, true])
    expect(boxes.map((b) => b.checked)).toEqual([true, false])
  })
})
