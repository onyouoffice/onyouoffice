import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { convertOdpToPptx, convertPptxToOdp, ODF_MIME } from '../src/index'
import { nodeAttrs, nodeChildren, nodeName, parseOdfXml, type XNode } from '../src/xml'
import {
  CONTENT_TYPES,
  ROOT_RELS,
  buildZip,
  entryNames,
  expectValidOdf,
  findAll,
  hasSoffice,
  odfText,
  pngBytes,
  readEntry,
  rels,
  sofficeToPdf,
} from './write-fixtures'

const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
  ' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'

const xfrm = (x: number, y: number, cx: number, cy: number, extra = ''): string =>
  `<a:xfrm${extra}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`

const nv = (id: number, name: string, ph = '', txBox = false): string =>
  `<p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr${txBox ? ' txBox="1"' : ''}/><p:nvPr>${ph}</p:nvPr></p:nvSpPr>`

const tree = (inner: string): string =>
  '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
  inner +
  '</p:spTree>'

const THEME =
  `<?xml version="1.0" encoding="UTF-8"?><a:theme ${NS} name="Office"><a:themeElements>` +
  '<a:clrScheme name="Office"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>' +
  '<a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2><a:accent1><a:srgbClr val="4472C4"/></a:accent1>' +
  '<a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4>' +
  '<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme>' +
  '<a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri Light"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>' +
  '<a:fmtScheme name="Office"/></a:themeElements></a:theme>'

const MASTER =
  `<?xml version="1.0" encoding="UTF-8"?><p:sldMaster ${NS}><p:cSld>` +
  '<p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>' +
  tree(
    `<p:sp>${nv(2, 'Title', '<p:ph type="title"/>')}<p:spPr>${xfrm(838200, 365125, 10515600, 1325563)}</p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:p/></p:txBody></p:sp>` +
      `<p:sp>${nv(3, 'Body', '<p:ph type="body" idx="1"/>')}<p:spPr>${xfrm(838200, 1825625, 10515600, 4351338)}</p:spPr><p:txBody><a:bodyPr/><a:p/></p:txBody></p:sp>` +
      // a decoration on the master: drawn on every slide
      `<p:sp>${nv(4, 'Bar')}<p:spPr>${xfrm(0, 6700000, 12192000, 158000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:schemeClr val="accent2"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`,
  ) +
  '</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
  '<p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="4400"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle>' +
  '<p:bodyStyle><a:lvl1pPr marL="228600" indent="-228600"><a:buChar char="•"/><a:defRPr sz="2800"/></a:lvl1pPr><a:lvl2pPr marL="685800" indent="-228600"><a:buChar char="–"/><a:defRPr sz="2400"/></a:lvl2pPr></p:bodyStyle>' +
  '<p:otherStyle/></p:txStyles></p:sldMaster>'

const LAYOUT =
  `<?xml version="1.0" encoding="UTF-8"?><p:sldLayout ${NS}><p:cSld name="Title and Content">` +
  tree(
    // the layout moves the title; the slide's title placeholder has no xfrm of its own
    `<p:sp>${nv(2, 'Title', '<p:ph type="title"/>')}<p:spPr>${xfrm(720000, 360000, 10800000, 1080000)}</p:spPr><p:txBody><a:bodyPr/><a:p/></p:txBody></p:sp>` +
      `<p:sp>${nv(3, 'Content', '<p:ph idx="1"/>')}<p:spPr/><p:txBody><a:bodyPr/><a:p/></p:txBody></p:sp>`,
  ) +
  '</p:cSld></p:sldLayout>'

const run = (text: string, rPr = '<a:rPr lang="en-US"/>'): string =>
  `<a:r>${rPr}<a:t>${text}</a:t></a:r>`

const SLIDE1 =
  `<?xml version="1.0" encoding="UTF-8"?><p:sld ${NS}><p:cSld>` +
  '<p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFF2CC"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>' +
  tree(
    `<p:sp>${nv(2, 'Title 1', '<p:ph type="title"/>')}<p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p>${run('Hello deck')}</a:p></p:txBody></p:sp>` +
      `<p:sp>${nv(3, 'TextBox 2', '', true)}<p:spPr>${xfrm(914400, 1828800, 3657600, 914400)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
      `<p:txBody><a:bodyPr wrap="square" anchor="b"/><a:lstStyle/><a:p><a:pPr algn="ctr"/>${run('Bold text', '<a:rPr lang="en-US" b="1" sz="2400"><a:solidFill><a:srgbClr val="C00000"/></a:solidFill></a:rPr>')}${run(' and ')}` +
      `<a:r><a:rPr lang="en-US" i="1"><a:hlinkClick r:id="rId9"/></a:rPr><a:t>a link</a:t></a:r></a:p><a:p>${run('second line')}</a:p></p:txBody></p:sp>` +
      `<p:pic><p:nvPicPr><p:cNvPr id="4" name="Picture 3" descr="red dot"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId3"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
      `<p:spPr>${xfrm(6096000, 1828800, 1828800, 1828800)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>` +
      `<p:sp>${nv(5, 'Rectangle 4')}<p:spPr>${xfrm(914400, 3657600, 1828800, 914400)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:schemeClr val="accent1"><a:lumMod val="75000"/></a:schemeClr></a:solidFill><a:ln w="25400"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></p:spPr></p:sp>` +
      `<p:sp>${nv(6, 'Oval 5')}<p:spPr>${xfrm(3657600, 3657600, 914400, 914400)}<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill></p:spPr>` +
      '<p:style><a:lnRef idx="2"><a:schemeClr val="accent1"><a:shade val="50000"/></a:schemeClr></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style></p:sp>' +
      `<p:sp>${nv(7, 'Triangle 6')}<p:spPr>${xfrm(5486400, 3657600, 914400, 914400, ' flipV="1"')}<a:prstGeom prst="triangle"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="70AD47"/></a:solidFill></p:spPr></p:sp>` +
      `<p:sp>${nv(8, 'Rounded 7')}<p:spPr>${xfrm(7315200, 3657600, 1828800, 914400)}<a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="FFC000"/></a:solidFill></p:spPr>` +
      '<p:style><a:lnRef idx="0"><a:schemeClr val="accent1"/></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style>' +
      `<p:txBody><a:bodyPr anchor="ctr"/><a:p>${run('Label')}</a:p></p:txBody></p:sp>` +
      `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="9" name="Line 8"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${xfrm(914400, 5486400, 2743200, 457200, ' flipH="1"')}<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="12700"><a:solidFill><a:srgbClr val="0000FF"/></a:solidFill></a:ln></p:spPr></p:cxnSp>` +
      // a group: child space 0..1000 scaled ×2 into the slide
      '<p:grpSp><p:nvGrpSpPr><p:cNvPr id="10" name="Group 9"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
      `<p:grpSpPr><a:xfrm><a:off x="8000000" y="5000000"/><a:ext cx="2000000" cy="1000000"/><a:chOff x="0" y="0"/><a:chExt cx="1000000" cy="500000"/></a:xfrm></p:grpSpPr>` +
      `<p:sp>${nv(11, 'TextBox 10', '', true)}<p:spPr>${xfrm(100000, 100000, 500000, 200000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:p>${run('grouped')}</a:p></p:txBody></p:sp>` +
      '</p:grpSp>' +
      '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="12" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="0" y="0"/><a:ext cx="1" cy="1"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"/></a:graphic></p:graphicFrame>',
  ) +
  '</p:cSld></p:sld>'

const SLIDE2 =
  `<?xml version="1.0" encoding="UTF-8"?><p:sld ${NS}><p:cSld>` +
  tree(
    `<p:sp>${nv(2, 'Title 1', '<p:ph type="title"/>')}<p:spPr/><p:txBody><a:bodyPr/><a:p>${run('Agenda')}</a:p></p:txBody></p:sp>` +
      `<p:sp>${nv(3, 'Content 2', '<p:ph idx="1"/>')}<p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>` +
      `<a:p>${run('Point one')}</a:p><a:p><a:pPr lvl="1"/>${run('Detail')}</a:p><a:p>${run('Point two')}</a:p>` +
      `<a:p><a:pPr marL="0" indent="0"><a:buNone/></a:pPr>${run('No bullet')}</a:p></p:txBody></p:sp>` +
      // an empty placeholder: a prompt, not content
      `<p:sp>${nv(4, 'Subtitle', '<p:ph type="subTitle" idx="2"/>')}<p:spPr/><p:txBody><a:bodyPr/><a:p/></p:txBody></p:sp>`,
  ) +
  '</p:cSld></p:sld>'

const NOTES2 =
  `<?xml version="1.0" encoding="UTF-8"?><p:notes ${NS}><p:cSld>` +
  tree(
    `<p:sp>${nv(2, 'Notes', '<p:ph type="body" idx="1"/>')}<p:spPr/><p:txBody><a:bodyPr/><a:p>${run('Remember the agenda')}</a:p></p:txBody></p:sp>`,
  ) +
  '</p:cSld></p:notes>'

async function fixture(): Promise<Uint8Array> {
  return buildZip({
    '[Content_Types].xml': CONTENT_TYPES,
    '_rels/.rels': ROOT_RELS('ppt/presentation.xml'),
    'ppt/presentation.xml':
      `<?xml version="1.0" encoding="UTF-8"?><p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
      '<p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId3"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>',
    'ppt/_rels/presentation.xml.rels': rels([
      { id: 'rId1', type: 'slideMaster', target: 'slideMasters/slideMaster1.xml' },
      { id: 'rId2', type: 'slide', target: 'slides/slide1.xml' },
      { id: 'rId3', type: 'slide', target: 'slides/slide2.xml' },
    ]),
    'ppt/slideMasters/slideMaster1.xml': MASTER,
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels([
      { id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' },
      { id: 'rId2', type: 'theme', target: '../theme/theme1.xml' },
    ]),
    'ppt/slideLayouts/slideLayout1.xml': LAYOUT,
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels([
      { id: 'rId1', type: 'slideMaster', target: '../slideMasters/slideMaster1.xml' },
    ]),
    'ppt/theme/theme1.xml': THEME,
    'ppt/slides/slide1.xml': SLIDE1,
    'ppt/slides/_rels/slide1.xml.rels': rels([
      { id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' },
      { id: 'rId3', type: 'image', target: '../media/image1.png' },
      { id: 'rId9', type: 'hyperlink', target: 'https://example.com/', external: true },
    ]),
    'ppt/slides/slide2.xml': SLIDE2,
    'ppt/slides/_rels/slide2.xml.rels': rels([
      { id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' },
      { id: 'rId2', type: 'notesSlide', target: '../notesSlides/notesSlide1.xml' },
    ]),
    'ppt/notesSlides/notesSlide1.xml': NOTES2,
    'ppt/media/image1.png': pngBytes(),
  })
}

function styleProps(roots: XNode[], name: string | undefined): Record<string, string> {
  const style = findAll(roots, 'style:style').find((s) => nodeAttrs(s)['style:name'] === name)
  const out: Record<string, string> = {}
  for (const props of style ? nodeChildren(style) : []) Object.assign(out, nodeAttrs(props))
  return out
}

const pageChildren = (page: XNode): XNode[] =>
  nodeChildren(page).filter((n) => nodeName(n) && !nodeName(n)!.startsWith('#'))

describe('convertPptxToOdp', () => {
  it('writes slides, text boxes, placeholders, pictures, shapes, backgrounds and notes', async () => {
    const result = await convertPptxToOdp(await fixture())
    await expectValidOdf(result.odp, ODF_MIME.presentation)
    expect(result.slides).toBe(2)
    const content = await readEntry(result.odp, 'content.xml')
    const roots = parseOdfXml(content)!
    const pages = findAll(roots, 'draw:page')
    expect(pages).toHaveLength(2)

    // slide size on the master page layout
    const styles = await readEntry(result.odp, 'styles.xml')
    expect(styles).toContain('fo:page-width="33.8667cm" fo:page-height="19.05cm"')

    const [first, second] = pages
    const frames = findAll([first], 'draw:frame')
    const textOf = (frame: XNode): string => findAll([frame], 'text:p').map(odfText).join('\n')

    // the title placeholder takes the layout's geometry and the master's 44pt / theme font
    const title = frames.find((f) => textOf(f) === 'Hello deck')!
    expect(nodeAttrs(title)).toMatchObject({
      'svg:x': '2cm',
      'svg:y': '1cm',
      'svg:width': '30cm',
      'svg:height': '3cm',
    })
    const titleSpan = findAll([title], 'text:span')[0]
    expect(styleProps(roots, nodeAttrs(titleSpan)['text:style-name'])).toMatchObject({
      'fo:font-size': '44pt',
      'style:font-name': 'Calibri Light',
      'fo:color': '#000000',
    })
    // body anchor inherited from the master placeholder
    expect(
      styleProps(roots, nodeAttrs(title)['draw:style-name'])['draw:textarea-vertical-align'],
    ).toBe('middle')

    // the text box: position, run formatting, paragraph alignment, link, anchor
    const box = frames.find((f) => textOf(f).startsWith('Bold text'))!
    expect(nodeAttrs(box)).toMatchObject({
      'svg:x': '2.54cm',
      'svg:y': '5.08cm',
      'svg:width': '10.16cm',
      'svg:height': '2.54cm',
    })
    expect(textOf(box)).toBe('Bold text and a link\nsecond line')
    const boldSpan = findAll([box], 'text:span').find((s) => odfText(s) === 'Bold text')!
    expect(styleProps(roots, nodeAttrs(boldSpan)['text:style-name'])).toMatchObject({
      'fo:font-weight': 'bold',
      'fo:font-size': '24pt',
      'fo:color': '#c00000',
    })
    expect(
      styleProps(roots, nodeAttrs(findAll([box], 'text:p')[0])['text:style-name'])['fo:text-align'],
    ).toBe('center')
    expect(nodeAttrs(findAll([box], 'text:a')[0])['xlink:href']).toBe('https://example.com/')
    expect(styleProps(roots, nodeAttrs(box)['draw:style-name'])).toMatchObject({
      'draw:textarea-vertical-align': 'bottom',
      'draw:fill': 'none',
      'draw:stroke': 'none',
    })

    // the picture
    const picture = frames.find((f) => findAll([f], 'draw:image').length > 0)!
    expect(nodeAttrs(picture)).toMatchObject({ 'svg:x': '16.9333cm', 'svg:width': '5.08cm' })
    expect(nodeAttrs(findAll([picture], 'draw:image')[0])['xlink:href']).toBe('Pictures/image1.png')
    expect(await entryNames(result.odp)).toContain('Pictures/image1.png')

    // shapes: rect (theme color with lumMod, outline), ellipse (style lnRef shade), triangle (flipped), roundRect, line (flipH)
    const rect = findAll([first], 'draw:rect').find(
      (r) => !nodeAttrs(r)['draw:corner-radius'] && nodeAttrs(r)['svg:y'] === '10.16cm',
    )!
    expect(styleProps(roots, nodeAttrs(rect)['draw:style-name'])).toMatchObject({
      'draw:fill': 'solid',
      'draw:fill-color': '#2f5597',
      'draw:stroke': 'solid',
      'svg:stroke-color': '#000000',
      'svg:stroke-width': '0.0706cm',
    })
    const ellipse = findAll([first], 'draw:ellipse')[0]
    expect(styleProps(roots, nodeAttrs(ellipse)['draw:style-name'])).toMatchObject({
      'draw:fill-color': '#ff0000',
      'svg:stroke-color': '#223962',
    })
    const triangle = findAll([first], 'draw:custom-shape')[0]
    expect(nodeAttrs(findAll([triangle], 'draw:enhanced-geometry')[0])).toMatchObject({
      'draw:type': 'isosceles-triangle',
      'draw:mirror-vertical': 'true',
    })
    const rounded = findAll([first], 'draw:rect').find((r) => nodeAttrs(r)['draw:corner-radius'])!
    expect(nodeAttrs(rounded)['draw:corner-radius']).toBe('0.4233cm')
    // its text takes the style's font color (lt1), its fill stays the explicit one
    const label = findAll([rounded], 'text:span')[0]
    expect(odfText(label)).toBe('Label')
    expect(styleProps(roots, nodeAttrs(label)['text:style-name'])['fo:color']).toBe('#ffffff')
    expect(styleProps(roots, nodeAttrs(rounded)['draw:style-name'])['draw:fill-color']).toBe(
      '#ffc000',
    )
    const line = findAll([first], 'draw:line')[0]
    expect(nodeAttrs(line)).toMatchObject({
      'svg:x1': '10.16cm',
      'svg:x2': '2.54cm',
      'svg:y1': '15.24cm',
      'svg:y2': '16.51cm',
    })
    expect(styleProps(roots, nodeAttrs(line)['draw:style-name'])['svg:stroke-color']).toBe(
      '#0000ff',
    )
    // the master's decoration bar is drawn first, under the slide's shapes
    expect(nodeName(pageChildren(first)[0])).toBe('draw:rect')
    expect(
      styleProps(roots, nodeAttrs(pageChildren(first)[0])['draw:style-name'])['draw:fill-color'],
    ).toBe('#ed7d31')

    // the grouped text box lands in slide space: 8000000 + 100000 × 2
    const grouped = frames.find((f) => textOf(f) === 'grouped')!
    expect(nodeAttrs(grouped)).toMatchObject({
      'svg:x': '22.7778cm',
      'svg:y': '14.4444cm',
      'svg:width': '2.7778cm',
    })

    // backgrounds: the slide's own solid, and the master's bgRef (bg1 → white) on slide 2
    expect(styleProps(roots, nodeAttrs(first)['draw:style-name'])).toMatchObject({
      'draw:fill': 'solid',
      'draw:fill-color': '#fff2cc',
    })
    expect(styleProps(roots, nodeAttrs(second)['draw:style-name'])['draw:fill-color']).toBe(
      '#ffffff',
    )

    // slide 2: the body placeholder (layout idx 1 → master body geometry) with bullets by level
    const body = findAll([second], 'draw:frame').find((f) => textOf(f).includes('Point one'))!
    expect(nodeAttrs(body)).toMatchObject({ 'svg:x': '2.3283cm', 'svg:y': '5.0712cm' })
    const list = findAll([body], 'text:list')[0]
    const items = nodeChildren(list).filter((n) => nodeName(n) === 'text:list-item')
    expect(items.map((i) => odfText(findAll([i], 'text:p')[0]))).toEqual(['Point one', 'Point two'])
    expect(odfText(findAll([findAll([items[0]], 'text:list')[0]], 'text:p')[0])).toBe('Detail')
    expect(content).toMatch(/text:list-level-style-bullet text:level="2" text:bullet-char="–"/)
    // the buNone paragraph sits outside the list
    const noBullet = nodeChildren(findAll([body], 'draw:text-box')[0]).find(
      (n) => nodeName(n) === 'text:p',
    )!
    expect(odfText(noBullet)).toBe('No bullet')
    const pointSpan = findAll([items[0]], 'text:span')[0]
    expect(styleProps(roots, nodeAttrs(pointSpan)['text:style-name'])['fo:font-size']).toBe('28pt')
    // the empty subtitle placeholder is not drawn
    expect(
      findAll([second], 'draw:frame').filter((f) => !nodeAttrs(f)['presentation:class']),
    ).toHaveLength(2)

    // notes
    const notes = findAll([second], 'presentation:notes')[0]
    expect(odfText(findAll([notes], 'text:p')[0])).toBe('Remember the agenda')

    const dropped = Object.fromEntries(result.dropped.map((d) => [d.what, d.count]))
    expect(dropped).toEqual({ tables: 1, 'groups-flattened': 1 })
  })

  it('round-trips through convertOdpToPptx', async () => {
    const { odp } = await convertPptxToOdp(await fixture())
    await expectValidOdf(odp, ODF_MIME.presentation)
    const back = await convertOdpToPptx(odp)
    expect(back.slides).toBe(2)
    const zip = await JSZip.loadAsync(back.pptx)
    const slideXml = async (n: number): Promise<string> =>
      zip.file(`ppt/slides/slide${n}.xml`)!.async('string')
    const one = await slideXml(1)
    expect(one).toContain('Hello deck')
    expect(one).toContain('Bold text')
    expect(one).toContain('grouped')
    expect(one).toContain('<p:pic>')
    expect(Object.keys(zip.files).some((name) => name.startsWith('ppt/media/'))).toBe(true)
    const two = await slideXml(2)
    expect(two).toContain('Point one')
    expect(two).toContain('Detail')
    // the importer keeps text frames and pictures but counts draw:rect / ellipse / line / custom-shape
    // as dropped shapes (src/odp-pptx.ts SHAPES); notes are counted too
    const dropped = Object.fromEntries(back.dropped.map((d) => [d.what, d.count]))
    expect(dropped.shapes).toBe(7)
    expect(dropped.notes).toBe(1)
  })

  it('rejects a package that is not a presentation', async () => {
    await expect(convertPptxToOdp(await buildZip({ 'a.txt': 'x' }))).rejects.toMatchObject({
      code: 'unreadable',
    })
  })

  it.skipIf(!hasSoffice())('opens in LibreOffice (headless pdf)', async () => {
    const { odp } = await convertPptxToOdp(await fixture())
    expect(sofficeToPdf(odp, 'odp')).toBe(true)
  })
})
