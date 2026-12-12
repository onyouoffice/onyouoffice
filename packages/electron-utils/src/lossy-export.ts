/**
 * One policy for every converted copy the apps write (.odt/.ods/.odp/.rtf/
 * .epub) and for opening an imported file that converts with losses:
 *
 * - Before a lossy copy is written, one confirmation says how much is left out
 *   and, for a password-protected document, that the copy has no password.
 *   Cancel writes nothing.
 * - Save As never suggests the original file itself for a converted copy; it
 *   suggests "<name> (converted).<ext>" beside it.
 *
 * Converters report what they left out as `dropped` ({what, count}); the
 * count shown is the total.
 */

import { join, dirname, basename, extname } from 'node:path'
import type {
  BrowserWindow,
  Dialog,
  MessageBoxOptions as MessageBoxOptionsElectron,
} from 'electron'
import { createI18n, type Lang } from '../../i18n/src/index'

export interface DroppedItem {
  what: string
  count: number
}

const t = createI18n({
  zh: {
    lxTitle: '要另存为 .{ext} 副本吗？',
    lxDropped:
      '有 {count} 处内容无法保存为 .{ext}，副本中将不包含它们（例如脚注、页眉页脚、批注、图表或公式）。',
    lxPassword: '副本不带密码，任何拿到文件的人都能打开。',
    lxSave: '保存副本',
    lxCancel: '取消',
    lxOpenTitle: '有部分内容无法转换',
    lxOpenDropped:
      '这个文件中有 {count} 处内容无法转换，打开的副本中不包含它们。原文件不会被修改。',
    lxOpen: '打开副本',
    lxCopyName: '{name}（已转换）',
  },
  en: {
    lxTitle: 'Save a .{ext} copy?',
    lxDropped:
      "{count} items can't be kept in .{ext} and will be left out of the copy (for example footnotes, headers and footers, comments, charts or equations).",
    lxPassword: 'The copy has no password, so anyone with the file can open it.',
    lxSave: 'Save copy',
    lxCancel: 'Cancel',
    lxOpenTitle: "Some content can't be converted",
    lxOpenDropped:
      "{count} items in this file can't be converted and are left out of the copy that opens. The original file is not changed.",
    lxOpen: 'Open copy',
    lxCopyName: '{name} (converted)',
  },
  vi: {
    lxTitle: 'Lưu bản sao .{ext}?',
    lxDropped:
      '{count} mục không giữ được trong .{ext} và sẽ bị bỏ khỏi bản sao (ví dụ chú thích cuối trang, đầu trang và chân trang, bình luận, biểu đồ hoặc công thức).',
    lxPassword: 'Bản sao không có mật khẩu, nên ai có tệp cũng mở được.',
    lxSave: 'Lưu bản sao',
    lxCancel: 'Hủy',
    lxOpenTitle: 'Một số nội dung không chuyển đổi được',
    lxOpenDropped:
      '{count} mục trong tệp này không chuyển đổi được và không có trong bản sao được mở. Tệp gốc không bị thay đổi.',
    lxOpen: 'Mở bản sao',
    lxCopyName: '{name} (đã chuyển đổi)',
  },
  tr: {
    lxTitle: '.{ext} kopyası kaydedilsin mi?',
    lxDropped:
      '{count} öğe .{ext} biçiminde tutulamıyor ve kopyaya alınmayacak (örneğin dipnotlar, üst ve alt bilgiler, açıklamalar, grafikler veya denklemler).',
    lxPassword: 'Kopyanın parolası yok; dosyaya sahip olan herkes açabilir.',
    lxSave: 'Kopyayı kaydet',
    lxCancel: 'İptal',
    lxOpenTitle: 'Bazı içerikler dönüştürülemiyor',
    lxOpenDropped:
      'Bu dosyadaki {count} öğe dönüştürülemiyor ve açılan kopyada yer almıyor. Özgün dosya değişmez.',
    lxOpen: 'Kopyayı aç',
    lxCopyName: '{name} (dönüştürüldü)',
  },
  hu: {
    lxTitle: 'Menti .{ext} másolatként?',
    lxDropped:
      '{count} elem nem őrizhető meg .{ext} formátumban, ezért kimarad a másolatból (például lábjegyzetek, élőfejek és élőlábak, megjegyzések, diagramok vagy egyenletek).',
    lxPassword: 'A másolatnak nincs jelszava, így bárki megnyithatja, akinél a fájl van.',
    lxSave: 'Másolat mentése',
    lxCancel: 'Mégse',
    lxOpenTitle: 'Néhány tartalom nem alakítható át',
    lxOpenDropped:
      'A fájl {count} eleme nem alakítható át, ezért kimarad a megnyíló másolatból. Az eredeti fájl nem változik.',
    lxOpen: 'Másolat megnyitása',
    lxCopyName: '{name} (átalakítva)',
  },
  ja: {
    lxTitle: '.{ext} のコピーを保存しますか？',
    lxDropped:
      '{count} 件の内容は .{ext} に保存できないため、コピーには含まれません（脚注、ヘッダーとフッター、コメント、グラフ、数式など）。',
    lxPassword: 'コピーにはパスワードがかからないため、ファイルを持っている人は誰でも開けます。',
    lxSave: 'コピーを保存',
    lxCancel: 'キャンセル',
    lxOpenTitle: '変換できない内容があります',
    lxOpenDropped:
      'このファイルの {count} 件の内容は変換できないため、開くコピーには含まれません。元のファイルは変更されません。',
    lxOpen: 'コピーを開く',
    lxCopyName: '{name}（変換済み）',
  },
  ko: {
    lxTitle: '.{ext} 사본으로 저장할까요?',
    lxDropped:
      '{count}개 항목은 .{ext}에 담을 수 없어 사본에서 빠집니다(예: 각주, 머리글과 바닥글, 메모, 차트, 수식).',
    lxPassword: '사본에는 암호가 없어서 파일을 가진 사람은 누구나 열 수 있습니다.',
    lxSave: '사본 저장',
    lxCancel: '취소',
    lxOpenTitle: '일부 내용을 변환할 수 없습니다',
    lxOpenDropped:
      '이 파일의 {count}개 항목은 변환할 수 없어 열리는 사본에서 빠집니다. 원본 파일은 바뀌지 않습니다.',
    lxOpen: '사본 열기',
    lxCopyName: '{name} (변환됨)',
  },
  fr: {
    lxTitle: 'Enregistrer une copie .{ext} ?',
    lxDropped:
      '{count} éléments ne peuvent pas être conservés en .{ext} et ne figureront pas dans la copie (par exemple notes de bas de page, en-têtes et pieds de page, commentaires, graphiques ou équations).',
    lxPassword: 'La copie n’a pas de mot de passe : toute personne qui a le fichier peut l’ouvrir.',
    lxSave: 'Enregistrer la copie',
    lxCancel: 'Annuler',
    lxOpenTitle: 'Une partie du contenu ne peut pas être convertie',
    lxOpenDropped:
      '{count} éléments de ce fichier ne peuvent pas être convertis et sont absents de la copie ouverte. Le fichier d’origine n’est pas modifié.',
    lxOpen: 'Ouvrir la copie',
    lxCopyName: '{name} (converti)',
  },
  de: {
    lxTitle: 'Eine .{ext}-Kopie speichern?',
    lxDropped:
      '{count} Elemente lassen sich in .{ext} nicht erhalten und fehlen in der Kopie (zum Beispiel Fußnoten, Kopf- und Fußzeilen, Kommentare, Diagramme oder Formeln).',
    lxPassword: 'Die Kopie hat kein Kennwort – jeder, der die Datei hat, kann sie öffnen.',
    lxSave: 'Kopie speichern',
    lxCancel: 'Abbrechen',
    lxOpenTitle: 'Einige Inhalte lassen sich nicht konvertieren',
    lxOpenDropped:
      '{count} Elemente dieser Datei lassen sich nicht konvertieren und fehlen in der geöffneten Kopie. Die Originaldatei bleibt unverändert.',
    lxOpen: 'Kopie öffnen',
    lxCopyName: '{name} (konvertiert)',
  },
  es: {
    lxTitle: '¿Guardar una copia .{ext}?',
    lxDropped:
      '{count} elementos no se pueden conservar en .{ext} y quedarán fuera de la copia (por ejemplo notas al pie, encabezados y pies de página, comentarios, gráficos o ecuaciones).',
    lxPassword: 'La copia no tiene contraseña: cualquiera que tenga el archivo podrá abrirlo.',
    lxSave: 'Guardar copia',
    lxCancel: 'Cancelar',
    lxOpenTitle: 'Parte del contenido no se puede convertir',
    lxOpenDropped:
      '{count} elementos de este archivo no se pueden convertir y no aparecen en la copia que se abre. El archivo original no cambia.',
    lxOpen: 'Abrir copia',
    lxCopyName: '{name} (convertido)',
  },
  th: {
    lxTitle: 'บันทึกสำเนา .{ext} หรือไม่',
    lxDropped:
      'มี {count} รายการที่เก็บใน .{ext} ไม่ได้และจะไม่อยู่ในสำเนา (เช่น เชิงอรรถ หัวกระดาษและท้ายกระดาษ ความคิดเห็น แผนภูมิ หรือสมการ)',
    lxPassword: 'สำเนาไม่มีรหัสผ่าน ใครก็ตามที่มีไฟล์จะเปิดได้',
    lxSave: 'บันทึกสำเนา',
    lxCancel: 'ยกเลิก',
    lxOpenTitle: 'เนื้อหาบางส่วนแปลงไม่ได้',
    lxOpenDropped:
      'มี {count} รายการในไฟล์นี้ที่แปลงไม่ได้และจะไม่อยู่ในสำเนาที่เปิด ไฟล์ต้นฉบับจะไม่เปลี่ยนแปลง',
    lxOpen: 'เปิดสำเนา',
    lxCopyName: '{name} (แปลงแล้ว)',
  },
  id: {
    lxTitle: 'Simpan salinan .{ext}?',
    lxDropped:
      '{count} item tidak dapat dipertahankan di .{ext} dan tidak akan ada di salinan (misalnya catatan kaki, header dan footer, komentar, diagram, atau persamaan).',
    lxPassword:
      'Salinan tidak memiliki kata sandi, jadi siapa pun yang memiliki file bisa membukanya.',
    lxSave: 'Simpan salinan',
    lxCancel: 'Batal',
    lxOpenTitle: 'Sebagian konten tidak dapat dikonversi',
    lxOpenDropped:
      '{count} item dalam file ini tidak dapat dikonversi dan tidak ada di salinan yang dibuka. File asli tidak diubah.',
    lxOpen: 'Buka salinan',
    lxCopyName: '{name} (dikonversi)',
  },
  ru: {
    lxTitle: 'Сохранить копию в формате .{ext}?',
    lxDropped:
      '{count} элементов нельзя сохранить в .{ext}, и они не попадут в копию (например, сноски, колонтитулы, примечания, диаграммы или формулы).',
    lxPassword: 'У копии нет пароля: её сможет открыть любой, у кого есть файл.',
    lxSave: 'Сохранить копию',
    lxCancel: 'Отмена',
    lxOpenTitle: 'Часть содержимого не удаётся преобразовать',
    lxOpenDropped:
      '{count} элементов этого файла не удаётся преобразовать, их не будет в открытой копии. Исходный файл не изменится.',
    lxOpen: 'Открыть копию',
    lxCopyName: '{name} (преобразовано)',
  },
  ar: {
    lxTitle: 'هل تريد حفظ نسخة ‎.{ext}؟',
    lxDropped:
      'لا يمكن الاحتفاظ بـ {count} عنصرًا في ‎.{ext} ولن تُضمَّن في النسخة (مثل الحواشي السفلية والرؤوس والتذييلات والتعليقات والمخططات والمعادلات).',
    lxPassword: 'النسخة بلا كلمة مرور، لذا يمكن لأي شخص لديه الملف فتحه.',
    lxSave: 'حفظ النسخة',
    lxCancel: 'إلغاء',
    lxOpenTitle: 'تعذّر تحويل بعض المحتوى',
    lxOpenDropped:
      'تعذّر تحويل {count} عنصرًا في هذا الملف، ولن تظهر في النسخة التي تُفتح. لن يتغيّر الملف الأصلي.',
    lxOpen: 'فتح النسخة',
    lxCopyName: '{name} (محوّل)',
  },
  pt: {
    lxTitle: 'Salvar uma cópia .{ext}?',
    lxDropped:
      '{count} itens não podem ser mantidos em .{ext} e ficarão fora da cópia (por exemplo notas de rodapé, cabeçalhos e rodapés, comentários, gráficos ou equações).',
    lxPassword: 'A cópia não tem senha: qualquer pessoa com o arquivo pode abri-lo.',
    lxSave: 'Salvar cópia',
    lxCancel: 'Cancelar',
    lxOpenTitle: 'Parte do conteúdo não pode ser convertida',
    lxOpenDropped:
      '{count} itens deste arquivo não podem ser convertidos e ficam fora da cópia aberta. O arquivo original não é alterado.',
    lxOpen: 'Abrir cópia',
    lxCopyName: '{name} (convertido)',
  },
  it: {
    lxTitle: 'Salvare una copia .{ext}?',
    lxDropped:
      '{count} elementi non possono essere mantenuti in .{ext} e saranno esclusi dalla copia (ad esempio note a piè di pagina, intestazioni e piè di pagina, commenti, grafici o equazioni).',
    lxPassword: 'La copia non ha password: chiunque abbia il file può aprirlo.',
    lxSave: 'Salva copia',
    lxCancel: 'Annulla',
    lxOpenTitle: 'Parte del contenuto non può essere convertita',
    lxOpenDropped:
      '{count} elementi di questo file non possono essere convertiti e sono esclusi dalla copia aperta. Il file originale non viene modificato.',
    lxOpen: 'Apri copia',
    lxCopyName: '{name} (convertito)',
  },
  pl: {
    lxTitle: 'Zapisać kopię .{ext}?',
    lxDropped:
      'Elementów, których nie da się zachować w .{ext}: {count}. Zostaną pominięte w kopii (na przykład przypisy, nagłówki i stopki, komentarze, wykresy lub równania).',
    lxPassword: 'Kopia nie ma hasła, więc każdy, kto ma plik, może go otworzyć.',
    lxSave: 'Zapisz kopię',
    lxCancel: 'Anuluj',
    lxOpenTitle: 'Części zawartości nie da się przekonwertować',
    lxOpenDropped:
      'Elementów tego pliku, których nie da się przekonwertować: {count}. Nie ma ich w otwieranej kopii. Oryginalny plik się nie zmienia.',
    lxOpen: 'Otwórz kopię',
    lxCopyName: '{name} (przekonwertowany)',
  },
  cs: {
    lxTitle: 'Uložit kopii .{ext}?',
    lxDropped:
      'Položek, které nelze v .{ext} zachovat: {count}. V kopii nebudou (například poznámky pod čarou, záhlaví a zápatí, komentáře, grafy nebo rovnice).',
    lxPassword: 'Kopie nemá heslo, takže ji otevře každý, kdo má soubor.',
    lxSave: 'Uložit kopii',
    lxCancel: 'Zrušit',
    lxOpenTitle: 'Část obsahu nelze převést',
    lxOpenDropped:
      'Položek tohoto souboru, které nelze převést: {count}. V otevřené kopii nebudou. Původní soubor se nemění.',
    lxOpen: 'Otevřít kopii',
    lxCopyName: '{name} (převedeno)',
  },
  nl: {
    lxTitle: 'Een .{ext}-kopie bewaren?',
    lxDropped:
      '{count} onderdelen kunnen niet in .{ext} worden bewaard en ontbreken in de kopie (bijvoorbeeld voetnoten, kop- en voetteksten, opmerkingen, grafieken of vergelijkingen).',
    lxPassword: 'De kopie heeft geen wachtwoord; iedereen met het bestand kan het openen.',
    lxSave: 'Kopie bewaren',
    lxCancel: 'Annuleren',
    lxOpenTitle: 'Een deel van de inhoud kan niet worden geconverteerd',
    lxOpenDropped:
      '{count} onderdelen van dit bestand kunnen niet worden geconverteerd en ontbreken in de kopie die opent. Het originele bestand blijft ongewijzigd.',
    lxOpen: 'Kopie openen',
    lxCopyName: '{name} (geconverteerd)',
  },
  ms: {
    lxTitle: 'Simpan salinan .{ext}?',
    lxDropped:
      '{count} item tidak dapat dikekalkan dalam .{ext} dan tidak akan ada dalam salinan (contohnya nota kaki, pengepala dan pengaki, ulasan, carta atau persamaan).',
    lxPassword: 'Salinan tiada kata laluan, jadi sesiapa yang ada fail boleh membukanya.',
    lxSave: 'Simpan salinan',
    lxCancel: 'Batal',
    lxOpenTitle: 'Sebahagian kandungan tidak dapat ditukar',
    lxOpenDropped:
      '{count} item dalam fail ini tidak dapat ditukar dan tiada dalam salinan yang dibuka. Fail asal tidak diubah.',
    lxOpen: 'Buka salinan',
    lxCopyName: '{name} (ditukar)',
  },
  he: {
    lxTitle: 'לשמור עותק ‎.{ext}?',
    lxDropped:
      'לא ניתן לשמור {count} פריטים ב-‎.{ext} והם לא ייכללו בעותק (למשל הערות שוליים, כותרות עליונות ותחתונות, הערות, תרשימים או משוואות).',
    lxPassword: 'לעותק אין סיסמה, כך שכל מי שיש לו את הקובץ יכול לפתוח אותו.',
    lxSave: 'שמירת עותק',
    lxCancel: 'ביטול',
    lxOpenTitle: 'לא ניתן להמיר חלק מהתוכן',
    lxOpenDropped:
      'לא ניתן להמיר {count} פריטים בקובץ, והם לא ייכללו בעותק שנפתח. הקובץ המקורי לא ישתנה.',
    lxOpen: 'פתיחת העותק',
    lxCopyName: '{name} (מומר)',
  },
  hi: {
    lxTitle: 'क्या .{ext} प्रति सहेजनी है?',
    lxDropped:
      '{count} आइटम .{ext} में नहीं रखे जा सकते और प्रति में शामिल नहीं होंगे (जैसे फ़ुटनोट, हेडर और फ़ुटर, टिप्पणियाँ, चार्ट या समीकरण)।',
    lxPassword: 'प्रति पर पासवर्ड नहीं है, इसलिए जिसके पास फ़ाइल है वह इसे खोल सकता है।',
    lxSave: 'प्रति सहेजें',
    lxCancel: 'रद्द करें',
    lxOpenTitle: 'कुछ सामग्री बदली नहीं जा सकती',
    lxOpenDropped:
      'इस फ़ाइल के {count} आइटम बदले नहीं जा सकते और खुलने वाली प्रति में शामिल नहीं हैं। मूल फ़ाइल नहीं बदलेगी।',
    lxOpen: 'प्रति खोलें',
    lxCopyName: '{name} (बदला गया)',
  },
  'zh-TW': {
    lxTitle: '要另存為 .{ext} 副本嗎？',
    lxDropped:
      '有 {count} 處內容無法保存為 .{ext}，副本中將不包含它們（例如註腳、頁首頁尾、註解、圖表或方程式）。',
    lxPassword: '副本沒有密碼，任何拿到檔案的人都能開啟。',
    lxSave: '儲存副本',
    lxCancel: '取消',
    lxOpenTitle: '部分內容無法轉換',
    lxOpenDropped:
      '這個檔案中有 {count} 處內容無法轉換，開啟的副本中不包含它們。原始檔案不會被修改。',
    lxOpen: '開啟副本',
    lxCopyName: '{name}（已轉換）',
  },
})

type MessageBoxOptions = MessageBoxOptionsElectron

/** the part of Electron's dialog this module uses (injectable for tests) */
export type LossyExportDialog = Pick<Dialog, 'showMessageBox'>

export function droppedTotal(dropped: readonly DroppedItem[] | undefined): number {
  return (dropped ?? []).reduce((sum, item) => sum + Math.max(0, item.count), 0)
}

/**
 * Ask before writing a lossy or password-less converted copy. Resolves true
 * when nothing needs asking (no losses, no password) or the user chose Save.
 */
export async function confirmLossyExport(
  dialog: LossyExportDialog,
  parent: BrowserWindow | null | undefined,
  lang: Lang,
  input: { ext: string; dropped?: readonly DroppedItem[]; passwordProtected?: boolean },
): Promise<boolean> {
  const count = droppedTotal(input.dropped)
  if (count === 0 && !input.passwordProtected) return true
  const ext = input.ext.replace(/^\./, '')
  const lines = [
    ...(count > 0 ? [t(lang, 'lxDropped', { count, ext })] : []),
    ...(input.passwordProtected ? [t(lang, 'lxPassword')] : []),
  ]
  const options: MessageBoxOptions = {
    type: 'warning',
    message: t(lang, 'lxTitle', { ext }),
    detail: lines.join('\n\n'),
    buttons: [t(lang, 'lxSave'), t(lang, 'lxCancel')],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  }
  const { response } = parent
    ? await dialog.showMessageBox(parent, options)
    : await dialog.showMessageBox(options)
  return response === 0
}

/** Opening a file whose conversion left content out: true opens the copy. */
export async function confirmLossyOpen(
  dialog: LossyExportDialog,
  parent: BrowserWindow | null | undefined,
  lang: Lang,
  dropped: readonly DroppedItem[] | undefined,
  breakdown?: string,
): Promise<boolean> {
  const count = droppedTotal(dropped)
  if (count === 0) return true
  const options: MessageBoxOptions = {
    type: 'warning',
    message: t(lang, 'lxOpenTitle'),
    detail: [t(lang, 'lxOpenDropped', { count }), breakdown].filter(Boolean).join('\n\n'),
    buttons: [t(lang, 'lxOpen'), t(lang, 'lxCancel')],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  }
  const { response } = parent
    ? await dialog.showMessageBox(parent, options)
    : await dialog.showMessageBox(options)
  return response === 0
}

/**
 * The Save As suggestion for a converted copy of `originalPath`: never the
 * original itself, but "<name> (converted).<ext>" beside it.
 */
export function convertedCopyPath(originalPath: string, lang: Lang, ext?: string): string {
  const extension = ext ? `.${ext.replace(/^\./, '')}` : extname(originalPath)
  const stem = basename(originalPath, extname(originalPath))
  return join(dirname(originalPath), `${t(lang, 'lxCopyName', { name: stem })}${extension}`)
}
