import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { Lang } from '@genoffice/i18n'
import type { RecentEntry } from '../../shared/home-api'
import { FileBadge } from './file-badge'
import './quick-switcher.css'

/** a command the switcher can run (New Document, Open file, Settings, ...) */
export interface QuickActionItem {
  id: string
  label: string
  /** secondary text, e.g. a shortcut or a short description */
  hint?: string
  /** file extension whose badge stands in for the action's icon */
  ext?: string
  onRun: () => void
}

/** one workspace search result */
export interface QuickSearchHit {
  path: string
  name: string
  ext: string
  snippet?: string
}

export interface QuickSwitcherProps {
  open: boolean
  onClose: () => void
  recentEntries: readonly RecentEntry[]
  onOpenPath: (path: string) => void
  onSearchFiles?: (query: string) => Promise<QuickSearchHit[]>
  quickActions: readonly QuickActionItem[]
  lang: Lang
}

export type QuickSwitcherItem =
  | {
      kind: 'file'
      key: string
      path: string
      name: string
      ext: string
      folder: string
      snippet?: string
      source: 'recent' | 'search'
    }
  | { kind: 'action'; key: string; action: QuickActionItem }

/** debounce before the workspace search runs, in ms */
export const QUICK_SWITCHER_SEARCH_DELAY = 160
/** recent files listed while the query is empty */
export const QUICK_SWITCHER_EMPTY_RECENTS = 8
/** cap per section once the user types */
export const QUICK_SWITCHER_MAX_PER_SECTION = 30

const STRINGS = {
  en: {
    search: 'Search',
    placeholder: 'Search files and commands…',
    recent: 'Recent',
    files: 'Files',
    workspace: 'In your workspace',
    actions: 'Actions',
    empty: 'No matches',
    searching: 'Searching…',
    navigate: 'Navigate',
    open: 'Open',
    close: 'Close',
    label: 'Quick switcher',
  },
  ko: {
    search: '검색',
    placeholder: '파일과 명령 검색…',
    recent: '최근 항목',
    files: '파일',
    workspace: '작업 공간에서',
    actions: '작업',
    empty: '일치하는 항목이 없습니다',
    searching: '검색 중…',
    navigate: '이동',
    open: '열기',
    close: '닫기',
    label: '빠른 전환',
  },
  zh: {
    search: '搜索',
    placeholder: '搜索文件和命令…',
    recent: '最近使用',
    files: '文件',
    workspace: '工作区内',
    actions: '操作',
    empty: '没有匹配项',
    searching: '正在搜索…',
    navigate: '移动',
    open: '打开',
    close: '关闭',
    label: '快速切换',
  },
  'zh-TW': {
    search: '搜尋',
    placeholder: '搜尋檔案與指令…',
    recent: '最近使用',
    files: '檔案',
    workspace: '工作區內',
    actions: '動作',
    empty: '找不到符合的項目',
    searching: '搜尋中…',
    navigate: '移動',
    open: '開啟',
    close: '關閉',
    label: '快速切換',
  },
  ja: {
    search: '検索',
    placeholder: 'ファイルとコマンドを検索…',
    recent: '最近使った項目',
    files: 'ファイル',
    workspace: 'ワークスペース内',
    actions: '操作',
    empty: '一致する項目はありません',
    searching: '検索中…',
    navigate: '移動',
    open: '開く',
    close: '閉じる',
    label: 'クイック切り替え',
  },
  fr: {
    search: 'Rechercher',
    placeholder: 'Rechercher des fichiers et des commandes…',
    recent: 'Récents',
    files: 'Fichiers',
    workspace: 'Dans votre espace de travail',
    actions: 'Actions',
    empty: 'Aucun résultat',
    searching: 'Recherche en cours…',
    navigate: 'Naviguer',
    open: 'Ouvrir',
    close: 'Fermer',
    label: 'Accès rapide',
  },
  de: {
    search: 'Suchen',
    placeholder: 'Dateien und Befehle suchen…',
    recent: 'Zuletzt verwendet',
    files: 'Dateien',
    workspace: 'Im Arbeitsbereich',
    actions: 'Aktionen',
    empty: 'Keine Treffer',
    searching: 'Suche läuft…',
    navigate: 'Navigieren',
    open: 'Öffnen',
    close: 'Schließen',
    label: 'Schnellwechsel',
  },
  es: {
    search: 'Buscar',
    placeholder: 'Buscar archivos y comandos…',
    recent: 'Recientes',
    files: 'Archivos',
    workspace: 'En tu espacio de trabajo',
    actions: 'Acciones',
    empty: 'Sin resultados',
    searching: 'Buscando…',
    navigate: 'Navegar',
    open: 'Abrir',
    close: 'Cerrar',
    label: 'Cambio rápido',
  },
  it: {
    search: 'Cerca',
    placeholder: 'Cerca file e comandi…',
    recent: 'Recenti',
    files: 'File',
    workspace: 'Nell’area di lavoro',
    actions: 'Azioni',
    empty: 'Nessun risultato',
    searching: 'Ricerca in corso…',
    navigate: 'Sposta',
    open: 'Apri',
    close: 'Chiudi',
    label: 'Accesso rapido',
  },
  pt: {
    search: 'Pesquisar',
    placeholder: 'Pesquisar arquivos e comandos…',
    recent: 'Recentes',
    files: 'Arquivos',
    workspace: 'Na sua área de trabalho',
    actions: 'Ações',
    empty: 'Nenhum resultado',
    searching: 'Pesquisando…',
    navigate: 'Navegar',
    open: 'Abrir',
    close: 'Fechar',
    label: 'Acesso rápido',
  },
  nl: {
    search: 'Zoeken',
    placeholder: 'Bestanden en opdrachten zoeken…',
    recent: 'Recent',
    files: 'Bestanden',
    workspace: 'In je werkruimte',
    actions: 'Acties',
    empty: 'Geen resultaten',
    searching: 'Zoeken…',
    navigate: 'Navigeren',
    open: 'Openen',
    close: 'Sluiten',
    label: 'Snel wisselen',
  },
  ru: {
    search: 'Поиск',
    placeholder: 'Искать файлы и команды…',
    recent: 'Недавние',
    files: 'Файлы',
    workspace: 'В рабочей области',
    actions: 'Действия',
    empty: 'Ничего не найдено',
    searching: 'Поиск…',
    navigate: 'Перейти',
    open: 'Открыть',
    close: 'Закрыть',
    label: 'Быстрый переход',
  },
  pl: {
    search: 'Szukaj',
    placeholder: 'Szukaj plików i poleceń…',
    recent: 'Ostatnie',
    files: 'Pliki',
    workspace: 'W obszarze roboczym',
    actions: 'Czynności',
    empty: 'Brak wyników',
    searching: 'Wyszukiwanie…',
    navigate: 'Nawigacja',
    open: 'Otwórz',
    close: 'Zamknij',
    label: 'Szybkie przełączanie',
  },
  cs: {
    search: 'Hledat',
    placeholder: 'Hledat soubory a příkazy…',
    recent: 'Nedávné',
    files: 'Soubory',
    workspace: 'V pracovním prostoru',
    actions: 'Akce',
    empty: 'Žádné výsledky',
    searching: 'Vyhledávání…',
    navigate: 'Pohyb',
    open: 'Otevřít',
    close: 'Zavřít',
    label: 'Rychlé přepínání',
  },
  ar: {
    search: 'بحث',
    placeholder: 'البحث عن ملفات وأوامر…',
    recent: 'الأخيرة',
    files: 'الملفات',
    workspace: 'في مساحة العمل',
    actions: 'الإجراءات',
    empty: 'لا توجد نتائج',
    searching: 'جارٍ البحث…',
    navigate: 'تنقّل',
    open: 'فتح',
    close: 'إغلاق',
    label: 'التبديل السريع',
  },
  he: {
    search: 'חיפוש',
    placeholder: 'חיפוש קבצים ופקודות…',
    recent: 'אחרונים',
    files: 'קבצים',
    workspace: 'בסביבת העבודה',
    actions: 'פעולות',
    empty: 'אין תוצאות',
    searching: 'מתבצע חיפוש…',
    navigate: 'ניווט',
    open: 'פתיחה',
    close: 'סגירה',
    label: 'מעבר מהיר',
  },
  hi: {
    search: 'खोजें',
    placeholder: 'फ़ाइलें और कमांड खोजें…',
    recent: 'हाल ही में',
    files: 'फ़ाइलें',
    workspace: 'आपके कार्यस्थान में',
    actions: 'कार्रवाइयाँ',
    empty: 'कोई नतीजा नहीं',
    searching: 'खोज रहे हैं…',
    navigate: 'आगे बढ़ें',
    open: 'खोलें',
    close: 'बंद करें',
    label: 'तुरंत बदलें',
  },
  th: {
    search: 'ค้นหา',
    placeholder: 'ค้นหาไฟล์และคำสั่ง…',
    recent: 'ล่าสุด',
    files: 'ไฟล์',
    workspace: 'ในพื้นที่ทำงาน',
    actions: 'การทำงาน',
    empty: 'ไม่พบผลลัพธ์',
    searching: 'กำลังค้นหา…',
    navigate: 'เลื่อน',
    open: 'เปิด',
    close: 'ปิด',
    label: 'สลับอย่างรวดเร็ว',
  },
  id: {
    search: 'Cari',
    placeholder: 'Cari berkas dan perintah…',
    recent: 'Terbaru',
    files: 'Berkas',
    workspace: 'Di ruang kerja Anda',
    actions: 'Tindakan',
    empty: 'Tidak ada hasil',
    searching: 'Mencari…',
    navigate: 'Navigasi',
    open: 'Buka',
    close: 'Tutup',
    label: 'Beralih cepat',
  },
  ms: {
    search: 'Cari',
    placeholder: 'Cari fail dan perintah…',
    recent: 'Terbaharu',
    files: 'Fail',
    workspace: 'Dalam ruang kerja anda',
    actions: 'Tindakan',
    empty: 'Tiada padanan',
    searching: 'Mencari…',
    navigate: 'Navigasi',
    open: 'Buka',
    close: 'Tutup',
    label: 'Tukar pantas',
  },
  vi: {
    search: 'Tìm kiếm',
    placeholder: 'Tìm tệp và lệnh…',
    recent: 'Gần đây',
    files: 'Tệp',
    workspace: 'Trong không gian làm việc',
    actions: 'Thao tác',
    empty: 'Không có kết quả',
    searching: 'Đang tìm…',
    navigate: 'Di chuyển',
    open: 'Mở',
    close: 'Đóng',
    label: 'Chuyển nhanh',
  },
  tr: {
    search: 'Ara',
    placeholder: 'Dosya ve komut ara…',
    recent: 'Son kullanılanlar',
    files: 'Dosyalar',
    workspace: 'Çalışma alanında',
    actions: 'Eylemler',
    empty: 'Eşleşme yok',
    searching: 'Aranıyor…',
    navigate: 'Gezin',
    open: 'Aç',
    close: 'Kapat',
    label: 'Hızlı geçiş',
  },
  hu: {
    search: 'Keresés',
    placeholder: 'Fájlok és parancsok keresése…',
    recent: 'Legutóbbiak',
    files: 'Fájlok',
    workspace: 'A munkaterületen',
    actions: 'Műveletek',
    empty: 'Nincs találat',
    searching: 'Keresés…',
    navigate: 'Navigálás',
    open: 'Megnyitás',
    close: 'Bezárás',
    label: 'Gyors váltás',
  },
} as const

export type QuickSwitcherStrings = { [K in keyof (typeof STRINGS)['en']]: string }

/** UI strings for `lang`, falling back to English */
export function quickSwitcherStrings(lang: Lang): QuickSwitcherStrings {
  return STRINGS[lang] ?? STRINGS.en
}

/** the folder a path lives in, for the row hint ('' at the root) */
export function parentFolder(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, '')
  const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
  if (cut <= 0) return cut === 0 ? trimmed[0]! : ''
  return trimmed.slice(0, cut)
}

function tokens(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean)
}

/**
 * How well `text` matches every token: higher is better, -1 when a token is
 * missing. Prefix beats word start beats substring; `extra` text (a folder or
 * hint) can satisfy a token but scores lower.
 */
function score(needles: string[], text: string, extra = ''): number {
  const hay = text.toLowerCase()
  const more = extra.toLowerCase()
  let total = 0
  for (const n of needles) {
    const at = hay.indexOf(n)
    if (at === 0) total += 4
    else if (at > 0) total += /[\s._\-/\\()[\]]/.test(hay[at - 1]!) ? 3 : 2
    else if (more.includes(n)) total += 1
    else return -1
  }
  return total
}

function fileItem(
  e: { path: string; name: string; ext: string; snippet?: string },
  source: 'recent' | 'search',
): QuickSwitcherItem {
  return {
    kind: 'file',
    key: `file:${e.path}`,
    path: e.path,
    name: e.name,
    ext: e.ext,
    folder: parentFolder(e.path),
    snippet: e.snippet,
    source,
  }
}

function ranked<T>(list: readonly T[], rank: (item: T) => number, max: number): T[] {
  return list
    .map((item, i) => ({ item, i, s: rank(item) }))
    .filter((r) => r.s >= 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, max)
    .map((r) => r.item)
}

/**
 * The rows the switcher shows for `query`, in display order: matching recent
 * files, then workspace search hits not already listed, then matching quick
 * actions. With an empty query: the latest recent files and every action.
 * Missing (unreachable) recent files are skipped.
 */
export function filterQuickSwitcherItems(
  query: string,
  recentEntries: readonly RecentEntry[],
  quickActions: readonly QuickActionItem[],
  searchHits: readonly QuickSearchHit[] = [],
): QuickSwitcherItem[] {
  const needles = tokens(query)
  const recents = recentEntries.filter((e) => !e.missing)
  if (needles.length === 0) {
    return [
      ...recents.slice(0, QUICK_SWITCHER_EMPTY_RECENTS).map((e) => fileItem(e, 'recent')),
      ...quickActions.map((a): QuickSwitcherItem => ({
        kind: 'action',
        key: `action:${a.id}`,
        action: a,
      })),
    ]
  }
  const max = QUICK_SWITCHER_MAX_PER_SECTION
  const files = ranked(recents, (e) => score(needles, e.name, parentFolder(e.path)), max).map((e) =>
    fileItem(e, 'recent'),
  )
  const seen = new Set(files.map((f) => (f.kind === 'file' ? f.path : '')))
  const hits: QuickSwitcherItem[] = []
  for (const h of searchHits) {
    if (seen.has(h.path) || hits.length >= max) continue
    seen.add(h.path)
    hits.push(fileItem(h, 'search'))
  }
  const actions = ranked(quickActions, (a) => score(needles, a.label, a.hint ?? ''), max).map(
    (a): QuickSwitcherItem => ({ kind: 'action', key: `action:${a.id}`, action: a }),
  )
  return [...files, ...hits, ...actions]
}

/** index after moving `delta` rows, wrapping around a list of `count` rows */
export function stepIndex(current: number, delta: number, count: number): number {
  if (count <= 0) return 0
  return (((current + delta) % count) + count) % count
}

/** Cmd+K on macOS, Ctrl+K elsewhere (either is accepted so tests and Linux behave) */
export function isQuickSwitcherShortcut(e: {
  key: string
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
}): boolean {
  return e.key.toLowerCase() === 'k' && (!!e.metaKey || !!e.ctrlKey) && !e.altKey && !e.shiftKey
}

export function QuickSwitcher(props: QuickSwitcherProps) {
  if (!props.open) return null
  return <QuickSwitcherDialog {...props} />
}

function QuickSwitcherDialog({
  onClose,
  recentEntries,
  onOpenPath,
  onSearchFiles,
  quickActions,
  lang,
}: QuickSwitcherProps) {
  const s = quickSwitcherStrings(lang)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<QuickSearchHit[]>([])
  const [searching, setSearching] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // focus the input on open, hand focus back to the opener on close
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    inputRef.current?.focus()
    return () => opener?.focus()
  }, [])

  // debounced workspace search; a newer query drops the older answer
  useEffect(() => {
    const q = query.trim()
    if (!onSearchFiles || !q) {
      setHits([])
      setSearching(false)
      return
    }
    let stale = false
    setSearching(true)
    const timer = setTimeout(() => {
      onSearchFiles(q)
        .then((found) => {
          if (!stale) setHits(found)
        })
        .catch(() => {
          if (!stale) setHits([])
        })
        .finally(() => {
          if (!stale) setSearching(false)
        })
    }, QUICK_SWITCHER_SEARCH_DELAY)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query, onSearchFiles])

  const items = useMemo(
    () => filterQuickSwitcherItems(query, recentEntries, quickActions, hits),
    [query, recentEntries, quickActions, hits],
  )

  useEffect(() => setActive(0), [query])
  const current = Math.min(active, Math.max(0, items.length - 1))

  useEffect(() => {
    const row = listRef.current?.querySelector<HTMLElement>(`[data-index="${current}"]`)
    if (row && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' })
  }, [current])

  const run = (item: QuickSwitcherItem | undefined) => {
    if (!item) return
    onClose()
    if (item.kind === 'file') onOpenPath(item.path)
    else item.action.onRun()
  }

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(stepIndex(current, e.key === 'ArrowDown' ? 1 : -1, items.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(items[current])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
    } else if (e.key === 'Tab') {
      // the input is the only stop; Tab would otherwise leave the dialog
      e.preventDefault()
    }
  }

  const hasQuery = query.trim().length > 0
  const sectionOf = (item: QuickSwitcherItem): string =>
    item.kind === 'action'
      ? s.actions
      : item.source === 'search'
        ? s.workspace
        : hasQuery
          ? s.files
          : s.recent

  const listId = 'quick-switcher-list'
  const activeItem = items[current]

  return (
    <div className="qs-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="qs-card"
        role="dialog"
        aria-modal="true"
        aria-label={s.label}
        data-testid="quick-switcher-modal"
        onKeyDown={onKeyDown}
      >
        <div className="qs-search">
          <svg
            className="qs-search-icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M10.5 10.5 14 14"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <input
            ref={inputRef}
            className="qs-input"
            data-testid="quick-switcher-input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={activeItem ? `qs-opt-${current}` : undefined}
            aria-autocomplete="list"
            placeholder={s.placeholder}
            value={query}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setQuery(e.target.value)}
          />
          {searching && <span className="qs-spinner" aria-label={s.searching} role="status" />}
          <kbd className="qs-kbd">Esc</kbd>
        </div>

        <div className="qs-list" id={listId} role="listbox" ref={listRef} aria-label={s.label}>
          {items.length === 0 && (
            <div className="qs-empty" data-testid="quick-switcher-empty">
              {searching ? s.searching : s.empty}
            </div>
          )}
          {items.map((item, i) => {
            const section = sectionOf(item)
            const header = i === 0 || sectionOf(items[i - 1]!) !== section
            const selected = i === current
            return (
              <div key={item.key} role="presentation">
                {header && (
                  <div className="qs-section" role="presentation">
                    {section}
                  </div>
                )}
                <div
                  id={`qs-opt-${i}`}
                  className={`qs-row${selected ? ' is-active' : ''}`}
                  role="option"
                  aria-selected={selected}
                  data-index={i}
                  data-kind={item.kind}
                  onMouseMove={() => !selected && setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => run(item)}
                >
                  {item.kind === 'file' ? (
                    <>
                      <span className="qs-icon">
                        <FileBadge ext={item.ext} size={22} />
                      </span>
                      <span className="qs-text">
                        <span className="qs-label">{item.name}</span>
                        {item.snippet ? (
                          <span className="qs-sub">{item.snippet}</span>
                        ) : (
                          item.folder && (
                            <span className="qs-sub" title={item.path}>
                              {item.folder}
                            </span>
                          )
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="qs-icon">
                        {item.action.ext ? (
                          <FileBadge ext={item.action.ext} size={22} />
                        ) : (
                          <span className="qs-action-glyph" aria-hidden="true">
                            ›
                          </span>
                        )}
                      </span>
                      <span className="qs-text">
                        <span className="qs-label">{item.action.label}</span>
                      </span>
                      {item.action.hint && <span className="qs-hint">{item.action.hint}</span>}
                    </>
                  )}
                  {selected && (
                    <kbd className="qs-kbd qs-enter" aria-hidden="true">
                      ↵
                    </kbd>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div className="qs-footer" aria-hidden="true">
          <span>
            <kbd className="qs-kbd">↑</kbd>
            <kbd className="qs-kbd">↓</kbd> {s.navigate}
          </span>
          <span>
            <kbd className="qs-kbd">↵</kbd> {s.open}
          </span>
          <span>
            <kbd className="qs-kbd">Esc</kbd> {s.close}
          </span>
        </div>
      </div>
    </div>
  )
}
