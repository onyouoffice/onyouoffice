/**
 * Open → Save As → reopen, the way Docs uses this package: an .rtf opens as a
 * .docx copy, Save As writes .rtf back, and that file opens again. Text and
 * basic formatting must survive the whole loop.
 */

import { describe, expect, it } from 'vitest'
import { convertDocxToRtf, convertRtfToDocx } from '../src/index'
import { docxPart, paragraphTexts, rtfBytes } from './helpers'

// esbuild cooks `\uXXXX` inside String.raw templates, so the fixture spells
// the RTF control word \u as `{U}` and this restores it
const U = (source: string): string => source.replaceAll('{U}', '\\u')

const SAMPLE = U(String.raw`{\rtf1\ansi\ansicpg1252\deff0{\fonttbl{\f0\fswiss\fcharset0 Arial;}}
{\colortbl ;\red255\green0\blue0;}
\pard\f0\fs24 Pack \b boots\b0  and a \i map\i0 , \ul underlined\ulnone  and \cf1 red\cf0 .\par
\pard\qc\fs32 Centered title\par
\pard\fs24 caf\'e9 {U}49436?{U}50872? end\par
}`)

/** the w:r holding `text`, with its properties */
function runWith(documentXml: string, text: string): string {
  const run = [...documentXml.matchAll(/<w:r>[\s\S]*?<\/w:r>/g)]
    .map((m) => m[0])
    .find((candidate) => candidate.includes(`>${text}<`))
  expect(run, `no run holds "${text}"`).toBeTruthy()
  return run!
}

describe('RTF: open, save as .rtf, reopen', () => {
  it('keeps the text, bold/italic/underline, colour, size and alignment', async () => {
    const opened = await convertRtfToDocx(rtfBytes(SAMPLE))
    const saved = await convertDocxToRtf(opened.docx)
    // Save As writes 7-bit RTF
    expect(saved.rtf.every((byte) => byte < 0x80)).toBe(true)
    expect(new TextDecoder().decode(saved.rtf.slice(0, 6))).toBe('{\\rtf1')
    const reopened = await convertRtfToDocx(saved.rtf)
    const document = await docxPart(reopened.docx, 'word/document.xml')

    expect(paragraphTexts(document).filter((text) => text.length > 0)).toEqual([
      'Pack boots and a map, underlined and red.',
      'Centered title',
      'café 서울 end',
    ])
    expect(runWith(document, 'boots')).toContain('<w:b/>')
    expect(runWith(document, 'map')).toContain('<w:i/>')
    expect(runWith(document, 'map')).not.toContain('<w:b/>')
    expect(runWith(document, 'underlined')).toMatch(/<w:u w:val="single"\/>/)
    expect(runWith(document, 'red')).toMatch(/<w:color w:val="FF0000"\/>/i)
    expect(runWith(document, 'Centered title')).toContain('<w:sz w:val="32"/>')
    expect(document).toContain('<w:jc w:val="center"/>')
    expect(reopened.dropped).toEqual([])
  })
})
