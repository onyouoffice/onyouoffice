import { describe, expect, it } from 'vitest'
import {
  decodeEntities,
  htmlToText,
  LIST_MAX_DEPTH,
  TITLE_MAX_CHARS,
} from '../../src/web-read/extract'

describe('htmlToText', () => {
  it('extracts title and readable text, dropping scripts, styles and chrome', () => {
    const html = `<!doctype html><html><head><title>Hello &amp; welcome</title>
      <style>body { color: red }</style><script>var x = "<p>not text</p>";</script></head>
      <body>
        <nav><a href="/">Home</a><a href="/about">About</a></nav>
        <header role="banner">Site banner</header>
        <h1>Main heading</h1>
        <p>First   paragraph with <strong>bold</strong> and <a href="/doc?a=1&amp;b=2">a link</a>.</p>
        <noscript>Enable JavaScript</noscript>
        <svg><text>vector text</text></svg>
        <ul><li>One</li><li>Two<ul><li>Nested</li></ul></li></ul>
        <ol><li>First</li><li>Second</li></ol>
        <pre><code>const a = 1
  indented()</code></pre>
        <p>Inline <code>x &lt; y</code> code.</p>
        <table><tr><th>Name</th><th>Value</th></tr><tr><td>a</td><td>1</td></tr></table>
        <div hidden>secret</div><div style="display:none">hidden too</div>
        <footer>Copyright footer</footer>
        <!-- a comment -->
      </body></html>`
    const page = htmlToText(html, 'https://example.com/base/page.html')
    expect(page.title).toBe('Hello & welcome')
    const text = page.text
    expect(text).toContain('# Main heading')
    expect(text).toContain(
      'First paragraph with bold and [a link](https://example.com/doc?a=1&b=2).',
    )
    expect(text).toContain('- One\n- Two\n  - Nested')
    expect(text).toContain('1. First\n2. Second')
    expect(text).toContain('```\nconst a = 1\n  indented()\n```')
    expect(text).toContain('Inline `x < y` code.')
    expect(text).toContain('Name | Value\na | 1')
    for (const gone of [
      'not text',
      'color: red',
      'Home',
      'About',
      'Site banner',
      'Enable JavaScript',
      'vector text',
      'secret',
      'hidden too',
      'Copyright footer',
      'a comment',
      'Hello & welcome',
    ]) {
      expect(text, gone).not.toContain(gone)
    }
    expect(text).not.toMatch(/\n{3,}/)
  })

  it('keeps only <main> when the page has one', () => {
    const html =
      '<body><div>Sidebar junk</div><main><p>Real content</p></main><div>More junk</div></body>'
    expect(htmlToText(html).text).toBe('Real content')
  })

  it('keeps every <article> when there is no <main>', () => {
    const html =
      '<div>junk</div><article><h2>A</h2><p>one</p></article><div>junk</div><article><p>two</p></article>'
    const text = htmlToText(html).text
    expect(text).toContain('## A')
    expect(text).toContain('one')
    expect(text).toContain('two')
    expect(text).not.toContain('junk')
  })

  it('drops links with unsafe schemes but keeps their text', () => {
    const text = htmlToText(
      '<p><a href="javascript:alert(1)">click</a> <a href="mailto:x@y.z">mail</a></p>',
    ).text
    expect(text).toBe('click mail')
  })

  it('survives unclosed and malformed markup', () => {
    const text = htmlToText('<head><title>T</title><body><p>a < b<p>second <b>bold').text
    expect(text).toContain('a < b')
    expect(text).toContain('second bold')
  })

  it('treats an unterminated script as dropped to the end', () => {
    expect(htmlToText('<p>before</p><script>while(1){}').text).toBe('before')
  })
})

describe('htmlToText: hostile and unusual pages', () => {
  it('does not leak a very long tag into the text', () => {
    const src = `data:image/png;base64,${'A'.repeat(10_000)}`
    const text = htmlToText(`<p>before</p><img src="${src}" alt="chart"><p>after</p>`).text
    expect(text).toBe('before\n\n[image: chart]\n\nafter')
  })

  it('handles ">" inside quoted attribute values', () => {
    expect(htmlToText('<p title="a > b">text</p>').text).toBe('text')
  })

  it('clamps an oversized title', () => {
    const page = htmlToText(`<title>${'t'.repeat(100_000)}</title><p>x</p>`)
    expect(page.title.length).toBeLessThanOrEqual(TITLE_MAX_CHARS + 1)
    expect(page.text).toBe('x')
  })

  it('reads a page wrapped in a single <form>', () => {
    expect(htmlToText('<body><form action="/x"><h1>Title</h1><p>Body</p></form></body>').text).toBe(
      '# Title\n\nBody',
    )
  })

  it('falls back to the whole page when <main> is empty', () => {
    expect(htmlToText('<body><main></main><div>Visible text</div></body>').text).toBe(
      'Visible text',
    )
  })

  it('does not drop a hidden or role-tagged body', () => {
    expect(htmlToText('<body hidden role="banner"><p>Still here</p></body>').text).toBe(
      'Still here',
    )
  })
})

describe('htmlToText: adversarial input stays linear and bounded', () => {
  const timed = <T>(fn: () => T): { value: T; ms: number } => {
    const started = performance.now()
    const value = fn()
    return { value, ms: performance.now() - started }
  }

  it.each([
    ['unclosed <title> openers', '<title'.repeat(200_000)],
    ['unclosed <title> with no close tag', `<title>${'<title> '.repeat(200_000)}`],
    ['unclosed <base> openers', '<base href=x '.repeat(100_000)],
    ['tags that never end', '<a b="c" '.repeat(100_000)],
    ['unterminated quotes', '<p x="'.repeat(100_000)],
    ['raw-text tags never closed', '<script>'.repeat(100_000)],
    ['near-miss close tags', `<script>${'</scrip'.repeat(200_000)}`],
    ['trailing spaces in <pre>', `<pre>${' '.repeat(300_000)}x</pre>`],
    ['nested anchors', `${'<a href="https://e.com/">'.repeat(50_000)}${'word '.repeat(20_000)}`],
  ])('%s', (_label, html) => {
    const { ms } = timed(() => htmlToText(html, 'https://example.com/', 30_000))
    expect(ms).toBeLessThan(1_500)
  })

  it('caps list nesting depth', () => {
    const html = `${'<ul><li>'.repeat(5_000)}deep${'</li></ul>'.repeat(5_000)}`
    const { value, ms } = timed(() => htmlToText(html))
    expect(ms).toBeLessThan(1_500)
    const indents = value.text.split('\n').map((line) => /^ */.exec(line)?.[0].length ?? 0)
    expect(Math.max(...indents)).toBeLessThanOrEqual((LIST_MAX_DEPTH - 1) * 2)
    expect(value.text).toContain('deep')
  })

  it('stops extracting at the character cap', () => {
    const html = `<ul>${'<li>item text here</li>'.repeat(200_000)}</ul>`
    const page = htmlToText(html, undefined, 1_000)
    expect(page.capped).toBe(true)
    expect(page.text.length).toBeLessThan(1_200)
    expect(htmlToText('<p>short</p>', undefined, 1_000).capped).toBe(false)
  })

  it('still finds title and base with the linear scans', () => {
    const page = htmlToText(
      '<TITLE data-x="1">My &amp; Title</TITLE ><base href="https://cdn.example.org/root/"><titles>no</titles><p><a href="doc">d</a></p>',
      'https://example.com/',
    )
    expect(page.title).toBe('My & Title')
    expect(page.text).toContain('[d](https://cdn.example.org/root/doc)')
  })
})

describe('decodeEntities', () => {
  it('decodes named and numeric references', () => {
    expect(decodeEntities('&lt;a&gt; &quot;q&quot; &#39;s&#39; &#x1F600; &mdash; &nbsp;|')).toBe(
      '<a> "q" \'s\' 😀 —  |',
    )
    expect(decodeEntities('&unknown; &#0; &#xD800;')).toBe('&unknown; � �')
  })
})
