import JSZip from 'jszip'

export const PNG_HEX =
  '89504e470d0a1a0a0000000d4948445200000002000000030802000000368849d60000001149444154789c63f8cfc0004460024e03003ed605fb5882cf460000000049454e44ae426082'

export const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEUlEQVR4nGP4z8AARGACTgMAPtYF+1iCz0YAAAAASUVORK5CYII='

/** RTF fixtures are written as JS strings of 7-bit characters; bytes go in through \'hh */
export function rtfBytes(source: string): Uint8Array {
  return Uint8Array.from(source, (ch) => ch.charCodeAt(0))
}

export async function docxPart(docx: Uint8Array, path: string): Promise<string> {
  const zip = await JSZip.loadAsync(docx)
  return (await zip.file(path)?.async('string')) ?? ''
}

export async function docxMedia(docx: Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(docx)
  return Object.keys(zip.files).filter((name) => name.startsWith('word/media/'))
}

/** the concatenated w:t text of each w:p, in order */
export function paragraphTexts(documentXml: string): string[] {
  const out: string[] = []
  for (const match of documentXml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)) {
    const texts = [...match[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1])
    out.push(texts.join(''))
  }
  return out
}

export function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}
