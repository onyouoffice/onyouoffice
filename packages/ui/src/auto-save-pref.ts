import type { Lang } from '@genoffice/i18n'
import { useCallback, useEffect, useState } from 'react'

/** the shell-wide AutoSave default; `updatedAt` is 0 until the user has ever set it */
export interface AutoSaveDefault {
  on: boolean
  updatedAt: number
}

export interface AutoSaveDefaultApi {
  getAutoSaveDefault(): Promise<AutoSaveDefault>
  onAutoSaveDefaultChanged(handler: (value: AutoSaveDefault) => void): () => void
}

export const NO_AUTO_SAVE_DEFAULT: AutoSaveDefault = { on: false, updatedAt: 0 }

/**
 * A per-window override only counts while its `base` still equals the global
 * `updatedAt`: flipping the shell setting invalidates every override at once,
 * even for editors that were not running at the time.
 */
export function resolveAutoSave(global: AutoSaveDefault, storedRaw: string | null): boolean {
  if (storedRaw === '1' || storedRaw === '0') {
    return global.updatedAt === 0 ? storedRaw === '1' : global.on
  }
  if (storedRaw) {
    try {
      const parsed: unknown = JSON.parse(storedRaw)
      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof (parsed as { on?: unknown }).on === 'boolean' &&
        (parsed as { base?: unknown }).base === global.updatedAt
      ) {
        return (parsed as { on: boolean }).on
      }
    } catch {
      // corrupt value: fall through to the global default
    }
  }
  return global.on
}

export function encodeAutoSaveOverride(on: boolean, global: AutoSaveDefault): string {
  return JSON.stringify({ on, base: global.updatedAt })
}

export function isAutoSaveDefault(value: unknown): value is AutoSaveDefault {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof (value as { on?: unknown }).on === 'boolean' &&
    typeof (value as { updatedAt?: unknown }).updatedAt === 'number'
  )
}

/**
 * AutoSave pill state for an editor window: the shell default, overridable
 * per window under `storageKey`. Works without the shell (standalone dev) by
 * falling back to the legacy '1'/'0' value.
 */
export function useAutoSavePref(
  storageKey: string,
  api: Partial<AutoSaveDefaultApi> | undefined,
): [boolean, (on: boolean) => void] {
  const [global, setGlobal] = useState<AutoSaveDefault>(NO_AUTO_SAVE_DEFAULT)
  const [autoSave, setAutoSaveState] = useState(() =>
    resolveAutoSave(NO_AUTO_SAVE_DEFAULT, localStorage.getItem(storageKey)),
  )

  useEffect(() => {
    let alive = true
    const apply = (value: AutoSaveDefault) => {
      if (!alive) return
      setGlobal(value)
      setAutoSaveState(resolveAutoSave(value, localStorage.getItem(storageKey)))
    }
    api
      ?.getAutoSaveDefault?.()
      .then((value) => {
        if (isAutoSaveDefault(value)) apply(value)
      })
      .catch(() => {})
    const off = api?.onAutoSaveDefaultChanged?.((value) => {
      if (isAutoSaveDefault(value)) apply(value)
    })
    return () => {
      alive = false
      off?.()
    }
  }, [api, storageKey])

  const setAutoSave = useCallback(
    (on: boolean) => {
      localStorage.setItem(storageKey, encodeAutoSaveOverride(on, global))
      setAutoSaveState(on)
    },
    [global, storageKey],
  )

  return [autoSave, setAutoSave]
}

/** The preference stays on while changes await an explicit save. */
export const autoSavePausedTip: Record<Lang, string> = {
  en: 'AutoSave is paused. Review the changes and choose Save to resume.',
  ko: '자동 저장이 일시 중지되었습니다. 변경 내용을 검토한 후 저장하면 자동 저장이 다시 시작됩니다.',
  zh: '自动保存已暂停。请检查更改并选择保存以恢复自动保存。',
  'zh-TW': '自動儲存已暫停。請檢查變更並選擇儲存以恢復自動儲存。',
  ja: '自動保存は一時停止中です。変更を確認して保存すると再開します。',
  fr: 'Enregistrement automatique en pause. Vérifiez les modifications et enregistrez pour le réactiver.',
  de: 'Automatisches Speichern pausiert. Änderungen prüfen und speichern, um fortzufahren.',
  es: 'Autoguardado en pausa. Revisa los cambios y guarda para reanudarlo.',
  th: 'หยุดการบันทึกอัตโนมัติชั่วคราว ตรวจสอบการเปลี่ยนแปลงแล้วเลือกบันทึกเพื่อเปิดใช้งานอีกครั้ง',
  id: 'Simpan otomatis dijeda. Tinjau perubahan dan pilih Simpan untuk melanjutkan.',
  ru: 'Автосохранение приостановлено. Проверьте изменения и сохраните документ, чтобы возобновить его.',
  ar: 'الحفظ التلقائي متوقف مؤقتًا. راجع التغييرات واختر حفظ لاستئنافه.',
  pt: 'Salvamento automático pausado. Revise as alterações e salve para retomar.',
  it: 'Salvataggio automatico in pausa. Controlla le modifiche e salva per riprenderlo.',
  pl: 'Autozapis wstrzymany. Sprawdź zmiany i zapisz dokument, aby go wznowić.',
  cs: 'Automatické ukládání je pozastaveno. Zkontrolujte změny a obnovte ho uložením dokumentu.',
  nl: 'Automatisch opslaan is gepauzeerd. Controleer de wijzigingen en sla op om te hervatten.',
  ms: 'Simpan automatik dijeda. Semak perubahan dan pilih Simpan untuk menyambung semula.',
  he: 'השמירה האוטומטית מושהית. יש לבדוק את השינויים ולשמור כדי לחדש אותה.',
  hi: 'अपने आप सेव करना रुका हुआ है। बदलावों की समीक्षा करें और इसे फिर से शुरू करने के लिए सेव करें।',
  vi: 'Đã tạm dừng tự động lưu. Kiểm tra thay đổi và chọn Lưu để tiếp tục.',
  tr: 'Otomatik kaydetme duraklatıldı. Değişiklikleri inceleyip devam etmek için kaydedin.',
  hu: 'Az automatikus mentés szünetel. Ellenőrizze a módosításokat, majd mentse a dokumentumot a folytatáshoz.',
}
