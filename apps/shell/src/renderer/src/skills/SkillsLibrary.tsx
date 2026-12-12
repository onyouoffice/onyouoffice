import { useMemo, useState } from 'react'
import { PRODUCT_NAME, type Lang } from '@genoffice/i18n'
import {
  countByCategory,
  isSkillEnabled,
  PICKER_CATEGORIES,
  type PickerCategory,
  type RegisteredSkill,
} from '@genoffice/agent-core/skills-engine'
import { useI18n } from '../locale'
import {
  draftProblem,
  personalSkillFromDraft,
  refreshSkillLibrary,
  useSkillLibrary,
  type PersonalSkillDraft,
} from './skill-library'
import { CATEGORY_LABEL, LicenseBadge } from './SlashSkillMenu'
import { skillsStrings } from './skills-strings'
import './skills.css'

const fill = (text: string, params: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m))

/**
 * The open SKILL.md compatibility note under the library's lead. `{product}`
 * is the product name. Kept here, like FoundSkills' SKILL_PACKAGES_TITLE, so
 * the shared `/` menu shards stay as they are.
 */
export const SKILL_COMPAT_NOTE: Record<Lang, { title: string; body: string }> = {
  zh: {
    title: '兼容社区技能',
    body: '{product} 支持开放的 SKILL.md 标准：在这里导入 SKILL.md 文件，或在下方“已安装的技能包”中导入来自 skills.sh、anthropics/skills 等社区目录的 .zip 或文件夹。',
  },
  en: {
    title: 'Works with community skills',
    body: '{product} supports the open SKILL.md standard: import a SKILL.md file here, or a .zip or folder under Installed skill packages, from community directories such as skills.sh or anthropics/skills.',
  },
  ja: {
    title: 'コミュニティのスキルに対応',
    body: '{product} はオープンな SKILL.md 標準に対応しています。skills.sh や anthropics/skills などのコミュニティから、SKILL.md ファイルはここで、.zip やフォルダーは下の「インストール済みのスキルパッケージ」で取り込めます。',
  },
  ko: {
    title: '커뮤니티 스킬 호환',
    body: '{product}는 공개 SKILL.md 표준을 지원합니다. skills.sh, anthropics/skills 같은 커뮤니티 모음에서 SKILL.md 파일은 여기서, .zip이나 폴더는 아래 설치된 스킬 패키지에서 가져올 수 있습니다.',
  },
  fr: {
    title: 'Compatible avec les compétences de la communauté',
    body: '{product} prend en charge le standard ouvert SKILL.md : importez ici un fichier SKILL.md, ou un .zip ou un dossier dans Paquets de compétences installés, depuis des annuaires communautaires comme skills.sh ou anthropics/skills.',
  },
  de: {
    title: 'Funktioniert mit Community-Skills',
    body: '{product} unterstützt den offenen SKILL.md-Standard: Importieren Sie hier eine SKILL.md-Datei oder unter „Installierte Skill-Pakete“ ein .zip oder einen Ordner aus Community-Verzeichnissen wie skills.sh oder anthropics/skills.',
  },
  es: {
    title: 'Compatible con habilidades de la comunidad',
    body: '{product} admite el estándar abierto SKILL.md: importa aquí un archivo SKILL.md, o un .zip o una carpeta en Paquetes de habilidades instalados, de directorios de la comunidad como skills.sh o anthropics/skills.',
  },
  th: {
    title: 'ใช้กับทักษะจากชุมชนได้',
    body: '{product} รองรับมาตรฐานเปิด SKILL.md: นำเข้าไฟล์ SKILL.md ได้ที่นี่ หรือ .zip และโฟลเดอร์ในแพ็กเกจทักษะที่ติดตั้งแล้วด้านล่าง จากแหล่งรวมของชุมชน เช่น skills.sh หรือ anthropics/skills',
  },
  id: {
    title: 'Kompatibel dengan skill komunitas',
    body: '{product} mendukung standar terbuka SKILL.md: impor file SKILL.md di sini, atau .zip dan folder di Paket skill terpasang, dari direktori komunitas seperti skills.sh atau anthropics/skills.',
  },
  ru: {
    title: 'Совместимо с навыками сообщества',
    body: '{product} поддерживает открытый стандарт SKILL.md: импортируйте здесь файл SKILL.md, а архив .zip или папку — в разделе «Установленные пакеты навыков», из каталогов сообщества, например skills.sh или anthropics/skills.',
  },
  ar: {
    title: 'متوافق مع مهارات المجتمع',
    body: 'يدعم {product} معيار SKILL.md المفتوح: استورد ملف SKILL.md هنا، أو ملف ‎.zip أو مجلدًا في حزم المهارات المثبّتة، من أدلة المجتمع مثل skills.sh أو anthropics/skills.',
  },
  pt: {
    title: 'Compatível com habilidades da comunidade',
    body: 'O {product} é compatível com o padrão aberto SKILL.md: importe aqui um arquivo SKILL.md, ou um .zip ou uma pasta em Pacotes de habilidades instalados, de diretórios da comunidade como skills.sh ou anthropics/skills.',
  },
  it: {
    title: 'Compatibile con le competenze della community',
    body: '{product} supporta lo standard aperto SKILL.md: importa qui un file SKILL.md, oppure uno .zip o una cartella in Pacchetti di competenze installati, da directory della community come skills.sh o anthropics/skills.',
  },
  pl: {
    title: 'Działa z umiejętnościami społeczności',
    body: '{product} obsługuje otwarty standard SKILL.md: zaimportuj tutaj plik SKILL.md, a archiwum .zip lub folder w sekcji Zainstalowane pakiety umiejętności, z katalogów społeczności, takich jak skills.sh czy anthropics/skills.',
  },
  cs: {
    title: 'Funguje s komunitními dovednostmi',
    body: '{product} podporuje otevřený standard SKILL.md: importujte zde soubor SKILL.md, nebo archiv .zip či složku v části Nainstalované balíčky dovedností, z komunitních katalogů, jako je skills.sh nebo anthropics/skills.',
  },
  nl: {
    title: 'Werkt met vaardigheden uit de community',
    body: '{product} ondersteunt de open SKILL.md-standaard: importeer hier een SKILL.md-bestand, of een .zip of map onder Geïnstalleerde vaardigheidspakketten, uit communitycatalogi zoals skills.sh of anthropics/skills.',
  },
  ms: {
    title: 'Serasi dengan kemahiran komuniti',
    body: '{product} menyokong piawaian terbuka SKILL.md: import fail SKILL.md di sini, atau .zip dan folder di Pakej kemahiran yang dipasang, daripada direktori komuniti seperti skills.sh atau anthropics/skills.',
  },
  he: {
    title: 'תואם למיומנויות מהקהילה',
    body: '{product} תומך בתקן הפתוח SKILL.md: אפשר לייבא כאן קובץ SKILL.md, או קובץ ‎.zip או תיקייה בחבילות מיומנויות מותקנות, מספריות קהילה כמו skills.sh או anthropics/skills.',
  },
  hi: {
    title: 'कम्युनिटी स्किल के साथ काम करता है',
    body: '{product} खुले SKILL.md मानक का समर्थन करता है: skills.sh या anthropics/skills जैसी कम्युनिटी निर्देशिकाओं से SKILL.md फ़ाइल यहाँ, और .zip या फ़ोल्डर नीचे इंस्टॉल किए गए स्किल पैकेज में इंपोर्ट करें।',
  },
  vi: {
    title: 'Tương thích với kỹ năng cộng đồng',
    body: '{product} hỗ trợ chuẩn mở SKILL.md: nhập tệp SKILL.md tại đây, hoặc tệp .zip hay thư mục trong Các gói kỹ năng đã cài, từ các thư mục cộng đồng như skills.sh hoặc anthropics/skills.',
  },
  tr: {
    title: 'Topluluk becerileriyle çalışır',
    body: '{product}, açık SKILL.md standardını destekler: skills.sh veya anthropics/skills gibi topluluk dizinlerinden bir SKILL.md dosyasını burada, .zip ya da klasörü Yüklü beceri paketleri altında içe aktarın.',
  },
  hu: {
    title: 'Közösségi készségekkel is működik',
    body: 'A(z) {product} támogatja a nyílt SKILL.md szabványt: SKILL.md fájlt itt, .zip-et vagy mappát a Telepített készségcsomagok alatt importálhat olyan közösségi gyűjteményekből, mint a skills.sh vagy az anthropics/skills.',
  },
  'zh-TW': {
    title: '相容社群技能',
    body: '{product} 支援開放的 SKILL.md 標準：在這裡匯入 SKILL.md 檔，或在下方「已安裝的技能套件」中匯入來自 skills.sh、anthropics/skills 等社群目錄的 .zip 或資料夾。',
  },
}

const EMPTY_DRAFT: PersonalSkillDraft = {
  name: '',
  slashCommand: '',
  description: '',
  promptTemplate: '',
}

/**
 * Settings › Skills › Skill library (also Home › Skills): every skill the chat's `/` menu can
 * offer, by category, with an on/off switch each, and the user's own
 * personal skills to create, edit, delete, import and export.
 */
export function SkillsLibrary(): React.JSX.Element {
  const { lang } = useI18n()
  const s = skillsStrings(lang)
  const compat = SKILL_COMPAT_NOTE[lang] ?? SKILL_COMPAT_NOTE.en
  const skills = useSkillLibrary()
  const api = window.onyouSkills
  const [category, setCategory] = useState<PickerCategory>('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  /** the form: a new skill (`editing` null) or the personal skill being edited */
  const [form, setForm] = useState<{
    editing: RegisteredSkill | null
    draft: PersonalSkillDraft
  } | null>(null)

  const counts = useMemo(() => countByCategory(skills, { includeDisabled: true }), [skills])
  const shown = useMemo(
    () => (category === 'all' ? skills : skills.filter((k) => k.scope === category)),
    [skills, category],
  )

  const run = async (task: () => Promise<unknown>): Promise<boolean> => {
    if (busy) return false
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await task()
      await refreshSkillLibrary()
      return true
    } catch (e) {
      setError(fill(s.failed, { reason: e instanceof Error ? e.message : String(e) }))
      return false
    } finally {
      setBusy(false)
    }
  }

  const toggle = (skill: RegisteredSkill) =>
    void run(() =>
      api!.setEnabled({ id: skill.id, scope: skill.scope, enabled: !isSkillEnabled(skill) }),
    )

  const remove = (skill: RegisteredSkill) => {
    if (!window.confirm(fill(s.removeConfirm, { name: skill.name }))) return
    void run(() => api!.remove(skill.id))
  }

  const save = async () => {
    if (!form) return
    const skill = personalSkillFromDraft(
      form.draft,
      new Set(skills.map((k) => k.id)),
      form.editing ?? undefined,
    )
    if (await run(() => api!.upsert(skill))) setForm(null)
  }

  const doImport = () =>
    void run(async () => {
      const result = await api!.import()
      if (result) setNotice(fill(s.importDone, { n: result.imported.length }))
    })

  const problem = form ? draftProblem(form.draft, skills, form.editing?.id) : null
  const canSave = !!form && !problem && !busy
  const personalCount = skills.filter((k) => k.scope === 'personal').length

  return (
    <section className="skill-lib">
      <h3 className="set-pane-title">{s.libTitle}</h3>
      <div className="set-field-desc set-intg-lead">{s.libDesc}</div>
      <aside className="skill-lib-compat" aria-label={compat.title}>
        <span className="skill-lib-compat-title">{compat.title}</span>
        <span className="skill-lib-compat-body">
          {fill(compat.body, { product: PRODUCT_NAME })}
        </span>
      </aside>

      <div className="skill-lib-head">
        <div className="set-intg-tabs set-intg-sections" role="tablist" aria-label={s.libTitle}>
          {PICKER_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === category}
              className={c.id === category ? 'set-intg-seg active' : 'set-intg-seg'}
              onClick={() => setCategory(c.id)}
            >
              {`${s[CATEGORY_LABEL[c.id]]} (${counts[c.id]})`}
            </button>
          ))}
        </div>
        {api && (
          <div className="skill-lib-actions">
            <button
              className="set-btn primary"
              disabled={busy}
              onClick={() => setForm({ editing: null, draft: EMPTY_DRAFT })}
            >
              {s.create}
            </button>
            <button className="set-btn" disabled={busy} onClick={doImport}>
              {s.importBtn}
            </button>
            <button
              className="set-btn"
              disabled={busy || personalCount === 0}
              onClick={() => void run(() => api.export())}
            >
              {s.exportBtn}
            </button>
          </div>
        )}
      </div>

      {error && <div className="skill-lib-error">{error}</div>}
      {notice && <div className="skill-lib-notice">{notice}</div>}

      {form && (
        <div className="skill-lib-form">
          <label>
            {s.fieldName}
            <input
              className="set-input"
              value={form.draft.name}
              maxLength={120}
              autoFocus
              onChange={(e) => setForm({ ...form, draft: { ...form.draft, name: e.target.value } })}
            />
          </label>
          <label>
            {s.fieldCommand}
            <input
              className="set-input"
              value={form.draft.slashCommand}
              maxLength={33}
              placeholder="/my-skill"
              onChange={(e) =>
                setForm({ ...form, draft: { ...form.draft, slashCommand: e.target.value } })
              }
            />
          </label>
          <label>
            {s.fieldDescription}
            <input
              className="set-input"
              value={form.draft.description}
              maxLength={1000}
              onChange={(e) =>
                setForm({ ...form, draft: { ...form.draft, description: e.target.value } })
              }
            />
          </label>
          <label>
            {s.fieldPrompt}
            <textarea
              className="set-input-multiline"
              value={form.draft.promptTemplate}
              placeholder={s.fieldPromptHint}
              onChange={(e) =>
                setForm({ ...form, draft: { ...form.draft, promptTemplate: e.target.value } })
              }
            />
          </label>
          {problem?.kind === 'badCommand' && <div className="skill-lib-error">{s.errCommand}</div>}
          {problem?.kind === 'commandTaken' && (
            <div className="skill-lib-error">{fill(s.errCommandTaken, { cmd: problem.cmd })}</div>
          )}
          <div className="skill-lib-form-foot">
            <button className="set-btn" disabled={busy} onClick={() => setForm(null)}>
              {s.cancel}
            </button>
            <button className="set-btn primary" disabled={!canSave} onClick={() => void save()}>
              {s.save}
            </button>
          </div>
        </div>
      )}

      <div className="skill-lib-list" role="tabpanel">
        {shown.length === 0 && <div className="skill-lib-empty">{s.libEmpty}</div>}
        {shown.map((skill) => (
          <div key={`${skill.pluginId}:${skill.id}`} className="skill-lib-row">
            <div className="skill-lib-main">
              <div className="skill-lib-title">
                <span>{skill.name}</span>
                {skill.slashCommand && <span className="skill-lib-cmd">/{skill.slashCommand}</span>}
                {skill.scope === 'open-source' && skill.openSource && (
                  <LicenseBadge license={skill.openSource.license} />
                )}
              </div>
              <div className="skill-lib-desc" title={skill.description}>
                {skill.description}
              </div>
              {skill.scope === 'open-source' && skill.openSource && (
                <div className="skill-lib-upstream">
                  {skill.openSource.upstreams.map((u) => `${u.name} (${u.license})`).join(' · ')}
                </div>
              )}
            </div>
            <div className="skill-lib-row-actions">
              {skill.scope === 'personal' && api && (
                <>
                  <button
                    className="set-btn"
                    disabled={busy}
                    onClick={() =>
                      setForm({
                        editing: skill,
                        draft: {
                          name: skill.name,
                          slashCommand: skill.slashCommand ?? '',
                          description: skill.description,
                          promptTemplate: skill.promptTemplate,
                        },
                      })
                    }
                  >
                    {s.edit}
                  </button>
                  <button
                    className="set-btn"
                    disabled={busy}
                    onClick={() => void run(() => api.export(skill.id))}
                  >
                    {s.exportBtn}
                  </button>
                  <button className="set-btn danger" disabled={busy} onClick={() => remove(skill)}>
                    {s.remove}
                  </button>
                </>
              )}
              <button
                className="set-switch"
                role="switch"
                aria-checked={isSkillEnabled(skill)}
                aria-label={fill(s.toggle, { name: skill.name })}
                disabled={busy || !api}
                onClick={() => toggle(skill)}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
