import type { Lang } from '@genoffice/i18n'

/** Projects strings: the composer project chip, Home › Projects and the shell's native
 * consent / memory-approval dialogs (the shell main imports this module directly). */
export interface ProjectsLabels {
  /** composer chip label when no project is active */
  chipNone: string
  /** composer chip tooltip */
  chipTitle: string
  /** chip menu: add a folder (folder picker + consent) */
  menuAdd: string
  /** chip menu body when nothing is added */
  menuEmpty: string
  /** Home section heading */
  sectionTitle: string
  /** Home section hint */
  sectionHint: string
  /** Home: add a folder */
  add: string
  /** Home: remove a project */
  remove: string
  /** Home: open the instructions editor */
  editInstructions: string
  /** editor heading ({name}) */
  instructionsTitle: string
  /** editor placeholder */
  instructionsPlaceholder: string
  save: string
  cancel: string
  /** the folder is gone (unplugged drive, moved) */
  missing: string
  /** save error ({error}) */
  saveFailed: string
  /** native folder picker title */
  pickTitle: string
  /** native consent dialog message ({name}) */
  consentMessage: string
  /** native consent dialog detail */
  consentDetail: string
  /** consent dialog button */
  allow: string
  /** memory approval dialog message */
  memoryMessage: string
  /** memory approval dialog lead-in ({name}); the diff follows */
  memoryDetail: string
  /** memory approval button */
  memorySave: string
}

export const PROJECTS_LABELS: Record<Lang, ProjectsLabels> = {
  zh: {
    chipNone: '无项目',
    chipTitle: 'AI 可读取的项目文件夹',
    menuAdd: '添加项目文件夹…',
    menuEmpty: '还没有项目',
    sectionTitle: '项目',
    sectionHint: 'AI 可以读取的文件夹。每个项目的 AGENTS.md 存放它的说明。',
    add: '添加文件夹',
    remove: '移除',
    editInstructions: '编辑 AGENTS.md',
    instructionsTitle: '“{name}”的说明',
    instructionsPlaceholder: 'AI 在这个项目里应该怎么做？例如语气、术语、哪些文件重要。',
    save: '保存',
    cancel: '取消',
    missing: '找不到文件夹',
    saveFailed: '无法保存：{error}',
    pickTitle: '选择项目文件夹',
    consentMessage: '允许 AI 读取“{name}”吗？',
    consentDetail:
      '这个文件夹中的文件可能会被读取并发送给你选择的 AI 服务。隐藏文件、.env 和密钥文件永远不会被读取。移除项目即可停止。文件夹中的 AGENTS.md 和 .onyou/memory.md 会影响 AI 的做法，所以只添加你信任的文件夹。',
    allow: '允许',
    memoryMessage: '把这条笔记保存到项目记忆吗？',
    memoryDetail: 'AI 想把以下内容添加到“{name}”的 .onyou/memory.md：',
    memorySave: '保存笔记',
  },
  en: {
    chipNone: 'No folder',
    chipTitle: 'Folder this chat can read',
    menuAdd: 'Add folder…',
    menuEmpty: 'No folders are on yet',
    sectionTitle: 'Manage folders',
    sectionHint:
      'The folders you work in. Turn one on so chats can read its files and follow its instructions.',
    add: 'Add folder…',
    remove: 'Remove from list',
    editInstructions: 'Edit instructions',
    instructionsTitle: 'Instructions for “{name}”',
    instructionsPlaceholder:
      'For example:\nWrite in plain, polite English.\nDates look like 2026-11-29.\nNever change figures in the source spreadsheets.',
    save: 'Save',
    cancel: 'Cancel',
    missing: 'Folder not found',
    saveFailed: 'Could not save: {error}',
    pickTitle: 'Choose a folder',
    consentMessage: 'Turn on “{name}”?',
    consentDetail:
      'Chats can then find, search and read files in this folder and follow its instructions. File contents a chat uses are sent to the service of the model you choose; with a local model they stay on this computer. Hidden files, .env and key files are never read. Turn the folder off to stop. The folder’s AGENTS.md and .onyou/memory.md guide what chats do, so only turn on folders you trust.',
    allow: 'Turn on',
    memoryMessage: 'Save this note to the folder’s memory?',
    memoryDetail: 'A chat wants to add these lines to .onyou/memory.md in “{name}”:',
    memorySave: 'Save note',
  },
  ja: {
    chipNone: 'プロジェクトなし',
    chipTitle: 'AI が読めるプロジェクトフォルダー',
    menuAdd: 'プロジェクトフォルダーを追加…',
    menuEmpty: 'プロジェクトはまだありません',
    sectionTitle: 'プロジェクト',
    sectionHint: 'AI が読めるフォルダーです。各プロジェクトの AGENTS.md に指示を書きます。',
    add: 'フォルダーを追加',
    remove: '削除',
    editInstructions: 'AGENTS.md を編集',
    instructionsTitle: '「{name}」の指示',
    instructionsPlaceholder:
      'このプロジェクトで AI にどう作業してほしいですか？ 例：文体、用語、重要なファイル。',
    save: '保存',
    cancel: 'キャンセル',
    missing: 'フォルダーが見つかりません',
    saveFailed: '保存できませんでした：{error}',
    pickTitle: 'プロジェクトフォルダーを選択',
    consentMessage: '「{name}」を AI に読ませますか？',
    consentDetail:
      'このフォルダーのファイルが読み取られ、選択した AI サービスに送信されることがあります。隠しファイル、.env、鍵ファイルは読み取りません。やめるにはプロジェクトを削除してください。フォルダー内の AGENTS.md と .onyou/memory.md は AI の動きを左右するため、信頼できるフォルダーだけを追加してください。',
    allow: '許可',
    memoryMessage: 'このメモをプロジェクトのメモリーに保存しますか？',
    memoryDetail: 'AI が「{name}」の .onyou/memory.md に次の行を追加しようとしています：',
    memorySave: 'メモを保存',
  },
  ko: {
    chipNone: '폴더 없음',
    chipTitle: '이 채팅이 읽을 수 있는 폴더',
    menuAdd: '폴더 추가…',
    menuEmpty: '아직 켜진 폴더가 없어요',
    sectionTitle: '폴더 관리',
    sectionHint: '작업하는 폴더예요. 켜 두면 채팅이 그 폴더의 파일을 읽고 지침을 따라요.',
    add: '폴더 추가…',
    remove: '목록에서 빼기',
    editInstructions: '지침 편집',
    instructionsTitle: '‘{name}’ 지침',
    instructionsPlaceholder:
      '예:\n존댓말로 쓴다.\n날짜는 2026-11-29 형식으로 적는다.\n원본 표의 숫자는 바꾸지 않는다.',
    save: '저장',
    cancel: '취소',
    missing: '폴더를 찾을 수 없어요',
    saveFailed: '저장하지 못했어요: {error}',
    pickTitle: '폴더 선택',
    consentMessage: '‘{name}’ 폴더를 켤까요?',
    consentDetail:
      '켜면 채팅이 이 폴더의 파일을 찾고 읽으며 지침을 따라요. 채팅에 쓰인 파일 내용은 고른 모델의 서비스로 보내지고, 로컬 모델이면 이 컴퓨터에만 있어요. 숨김 파일, .env, 키 파일은 읽지 않아요. 멈추려면 폴더를 끄세요. 폴더의 AGENTS.md와 .onyou/memory.md는 채팅이 하는 일에 영향을 주니, 믿을 수 있는 폴더만 켜세요.',
    allow: '켜기',
    memoryMessage: '이 메모를 폴더 기억에 저장할까요?',
    memoryDetail: '채팅이 ‘{name}’의 .onyou/memory.md에 다음 줄을 추가하려고 해요:',
    memorySave: '메모 저장',
  },
  fr: {
    chipNone: 'Aucun projet',
    chipTitle: 'Dossier de projet que l’IA peut lire',
    menuAdd: 'Ajouter un dossier de projet…',
    menuEmpty: 'Aucun projet pour l’instant',
    sectionTitle: 'Projets',
    sectionHint:
      'Dossiers que l’IA peut lire. Le fichier AGENTS.md de chaque projet contient ses instructions.',
    add: 'Ajouter un dossier',
    remove: 'Retirer',
    editInstructions: 'Modifier AGENTS.md',
    instructionsTitle: 'Instructions pour « {name} »',
    instructionsPlaceholder:
      'Comment l’IA doit-elle travailler dans ce projet ? Par exemple : ton, termes, fichiers importants.',
    save: 'Enregistrer',
    cancel: 'Annuler',
    missing: 'Dossier introuvable',
    saveFailed: 'Enregistrement impossible : {error}',
    pickTitle: 'Choisir un dossier de projet',
    consentMessage: 'Autoriser l’IA à lire « {name} » ?',
    consentDetail:
      'Les fichiers de ce dossier peuvent être lus et envoyés au fournisseur d’IA choisi. Les fichiers cachés, .env et les fichiers de clés ne sont jamais lus. Retirez le projet pour arrêter. Le fichier AGENTS.md et .onyou/memory.md du dossier guident l’IA : n’ajoutez que des dossiers de confiance.',
    allow: 'Autoriser',
    memoryMessage: 'Enregistrer cette note dans la mémoire du projet ?',
    memoryDetail: 'L’IA veut ajouter ces lignes à .onyou/memory.md dans « {name} » :',
    memorySave: 'Enregistrer la note',
  },
  de: {
    chipNone: 'Kein Projekt',
    chipTitle: 'Projektordner, den die KI lesen kann',
    menuAdd: 'Projektordner hinzufügen…',
    menuEmpty: 'Noch keine Projekte',
    sectionTitle: 'Projekte',
    sectionHint:
      'Ordner, die die KI lesen kann. Die AGENTS.md jedes Projekts enthält seine Anweisungen.',
    add: 'Ordner hinzufügen',
    remove: 'Entfernen',
    editInstructions: 'AGENTS.md bearbeiten',
    instructionsTitle: 'Anweisungen für „{name}“',
    instructionsPlaceholder:
      'Wie soll die KI in diesem Projekt arbeiten? Zum Beispiel: Ton, Begriffe, wichtige Dateien.',
    save: 'Speichern',
    cancel: 'Abbrechen',
    missing: 'Ordner nicht gefunden',
    saveFailed: 'Speichern fehlgeschlagen: {error}',
    pickTitle: 'Projektordner wählen',
    consentMessage: 'Der KI erlauben, „{name}“ zu lesen?',
    consentDetail:
      'Dateien in diesem Ordner können gelesen und an den gewählten KI-Anbieter gesendet werden. Versteckte Dateien, .env und Schlüsseldateien werden nie gelesen. Entfernen Sie das Projekt, um das zu beenden. AGENTS.md und .onyou/memory.md im Ordner steuern die KI. Fügen Sie nur Ordner hinzu, denen Sie vertrauen.',
    allow: 'Erlauben',
    memoryMessage: 'Diese Notiz im Projektgedächtnis speichern?',
    memoryDetail: 'Die KI möchte diese Zeilen zu .onyou/memory.md in „{name}“ hinzufügen:',
    memorySave: 'Notiz speichern',
  },
  es: {
    chipNone: 'Sin proyecto',
    chipTitle: 'Carpeta de proyecto que la IA puede leer',
    menuAdd: 'Añadir carpeta de proyecto…',
    menuEmpty: 'Aún no hay proyectos',
    sectionTitle: 'Proyectos',
    sectionHint:
      'Carpetas que la IA puede leer. El AGENTS.md de cada proyecto contiene sus instrucciones.',
    add: 'Añadir carpeta',
    remove: 'Quitar',
    editInstructions: 'Editar AGENTS.md',
    instructionsTitle: 'Instrucciones para «{name}»',
    instructionsPlaceholder:
      '¿Cómo debe trabajar la IA en este proyecto? Por ejemplo: tono, términos, archivos importantes.',
    save: 'Guardar',
    cancel: 'Cancelar',
    missing: 'No se encuentra la carpeta',
    saveFailed: 'No se pudo guardar: {error}',
    pickTitle: 'Elegir una carpeta de proyecto',
    consentMessage: '¿Permitir que la IA lea «{name}»?',
    consentDetail:
      'Los archivos de esta carpeta pueden leerse y enviarse al proveedor de IA que elijas. Los archivos ocultos, .env y de claves nunca se leen. Quita el proyecto para detenerlo. El AGENTS.md y el .onyou/memory.md de la carpeta guían a la IA, así que añade solo carpetas de confianza.',
    allow: 'Permitir',
    memoryMessage: '¿Guardar esta nota en la memoria del proyecto?',
    memoryDetail: 'La IA quiere añadir estas líneas a .onyou/memory.md en «{name}»:',
    memorySave: 'Guardar nota',
  },
  th: {
    chipNone: 'ไม่มีโปรเจกต์',
    chipTitle: 'โฟลเดอร์โปรเจกต์ที่ AI อ่านได้',
    menuAdd: 'เพิ่มโฟลเดอร์โปรเจกต์…',
    menuEmpty: 'ยังไม่มีโปรเจกต์',
    sectionTitle: 'โปรเจกต์',
    sectionHint: 'โฟลเดอร์ที่ AI อ่านได้ ไฟล์ AGENTS.md ของแต่ละโปรเจกต์เก็บคำแนะนำไว้',
    add: 'เพิ่มโฟลเดอร์',
    remove: 'นำออก',
    editInstructions: 'แก้ไข AGENTS.md',
    instructionsTitle: 'คำแนะนำสำหรับ “{name}”',
    instructionsPlaceholder: 'AI ควรทำงานในโปรเจกต์นี้อย่างไร เช่น น้ำเสียง คำศัพท์ ไฟล์ที่สำคัญ',
    save: 'บันทึก',
    cancel: 'ยกเลิก',
    missing: 'ไม่พบโฟลเดอร์',
    saveFailed: 'บันทึกไม่ได้: {error}',
    pickTitle: 'เลือกโฟลเดอร์โปรเจกต์',
    consentMessage: 'อนุญาตให้ AI อ่าน “{name}” หรือไม่',
    consentDetail:
      'ไฟล์ในโฟลเดอร์นี้อาจถูกอ่านและส่งไปยังผู้ให้บริการ AI ที่คุณเลือก ไฟล์ที่ซ่อน, .env และไฟล์คีย์จะไม่ถูกอ่านเลย นำโปรเจกต์ออกเพื่อหยุด AGENTS.md และ .onyou/memory.md ในโฟลเดอร์จะชี้นำการทำงานของ AI จึงควรเพิ่มเฉพาะโฟลเดอร์ที่คุณเชื่อถือ',
    allow: 'อนุญาต',
    memoryMessage: 'บันทึกโน้ตนี้ลงในหน่วยความจำของโปรเจกต์หรือไม่',
    memoryDetail: 'AI ต้องการเพิ่มบรรทัดเหล่านี้ลงใน .onyou/memory.md ของ “{name}”:',
    memorySave: 'บันทึกโน้ต',
  },
  id: {
    chipNone: 'Tanpa proyek',
    chipTitle: 'Folder proyek yang dapat dibaca AI',
    menuAdd: 'Tambahkan folder proyek…',
    menuEmpty: 'Belum ada proyek',
    sectionTitle: 'Proyek',
    sectionHint: 'Folder yang dapat dibaca AI. AGENTS.md di setiap proyek berisi instruksinya.',
    add: 'Tambahkan folder',
    remove: 'Hapus',
    editInstructions: 'Edit AGENTS.md',
    instructionsTitle: 'Instruksi untuk “{name}”',
    instructionsPlaceholder:
      'Bagaimana AI harus bekerja di proyek ini? Misalnya: gaya bahasa, istilah, file yang penting.',
    save: 'Simpan',
    cancel: 'Batal',
    missing: 'Folder tidak ditemukan',
    saveFailed: 'Tidak dapat menyimpan: {error}',
    pickTitle: 'Pilih folder proyek',
    consentMessage: 'Izinkan AI membaca “{name}”?',
    consentDetail:
      'File di folder ini dapat dibaca dan dikirim ke penyedia AI yang Anda pilih. File tersembunyi, .env, dan file kunci tidak pernah dibaca. Hapus proyek untuk berhenti. AGENTS.md dan .onyou/memory.md di folder ini memandu AI, jadi tambahkan hanya folder yang Anda percayai.',
    allow: 'Izinkan',
    memoryMessage: 'Simpan catatan ini ke memori proyek?',
    memoryDetail: 'AI ingin menambahkan baris berikut ke .onyou/memory.md di “{name}”:',
    memorySave: 'Simpan catatan',
  },
  ru: {
    chipNone: 'Без проекта',
    chipTitle: 'Папка проекта, которую может читать ИИ',
    menuAdd: 'Добавить папку проекта…',
    menuEmpty: 'Проектов пока нет',
    sectionTitle: 'Проекты',
    sectionHint:
      'Папки, которые может читать ИИ. В AGENTS.md каждого проекта хранятся его инструкции.',
    add: 'Добавить папку',
    remove: 'Удалить',
    editInstructions: 'Изменить AGENTS.md',
    instructionsTitle: 'Инструкции для «{name}»',
    instructionsPlaceholder:
      'Как ИИ должен работать в этом проекте? Например: тон, термины, важные файлы.',
    save: 'Сохранить',
    cancel: 'Отмена',
    missing: 'Папка не найдена',
    saveFailed: 'Не удалось сохранить: {error}',
    pickTitle: 'Выберите папку проекта',
    consentMessage: 'Разрешить ИИ читать «{name}»?',
    consentDetail:
      'Файлы из этой папки могут читаться и отправляться выбранному поставщику ИИ. Скрытые файлы, .env и файлы ключей не читаются никогда. Чтобы прекратить, удалите проект. AGENTS.md и .onyou/memory.md в папке управляют работой ИИ, поэтому добавляйте только папки, которым доверяете.',
    allow: 'Разрешить',
    memoryMessage: 'Сохранить эту заметку в память проекта?',
    memoryDetail: 'ИИ хочет добавить эти строки в .onyou/memory.md в «{name}»:',
    memorySave: 'Сохранить заметку',
  },
  ar: {
    chipNone: 'بلا مشروع',
    chipTitle: 'مجلد مشروع يمكن للذكاء الاصطناعي قراءته',
    menuAdd: 'إضافة مجلد مشروع…',
    menuEmpty: 'لا توجد مشاريع بعد',
    sectionTitle: 'المشاريع',
    sectionHint:
      'مجلدات يمكن للذكاء الاصطناعي قراءتها. يحتوي ملف AGENTS.md في كل مشروع على تعليماته.',
    add: 'إضافة مجلد',
    remove: 'إزالة',
    editInstructions: 'تحرير AGENTS.md',
    instructionsTitle: 'تعليمات «{name}»',
    instructionsPlaceholder:
      'كيف يجب أن يعمل الذكاء الاصطناعي في هذا المشروع؟ مثلًا: الأسلوب والمصطلحات والملفات المهمة.',
    save: 'حفظ',
    cancel: 'إلغاء',
    missing: 'المجلد غير موجود',
    saveFailed: 'تعذّر الحفظ: {error}',
    pickTitle: 'اختر مجلد مشروع',
    consentMessage: 'هل تسمح للذكاء الاصطناعي بقراءة «{name}»؟',
    consentDetail:
      'قد تُقرأ ملفات هذا المجلد وتُرسل إلى مزوّد الذكاء الاصطناعي الذي تختاره. لا تُقرأ أبدًا الملفات المخفية وملفات ‎.env‎ وملفات المفاتيح. أزل المشروع للإيقاف. يوجّه ملفا AGENTS.md و‎.onyou/memory.md‎ في المجلد عمل الذكاء الاصطناعي، لذا أضف فقط المجلدات التي تثق بها.',
    allow: 'سماح',
    memoryMessage: 'هل تريد حفظ هذه الملاحظة في ذاكرة المشروع؟',
    memoryDetail: 'يريد الذكاء الاصطناعي إضافة هذه الأسطر إلى ‎.onyou/memory.md‎ في «{name}»:',
    memorySave: 'حفظ الملاحظة',
  },
  pt: {
    chipNone: 'Nenhum projeto',
    chipTitle: 'Pasta de projeto que a IA pode ler',
    menuAdd: 'Adicionar pasta de projeto…',
    menuEmpty: 'Ainda não há projetos',
    sectionTitle: 'Projetos',
    sectionHint: 'Pastas que a IA pode ler. O AGENTS.md de cada projeto guarda as instruções dele.',
    add: 'Adicionar pasta',
    remove: 'Remover',
    editInstructions: 'Editar AGENTS.md',
    instructionsTitle: 'Instruções para “{name}”',
    instructionsPlaceholder:
      'Como a IA deve trabalhar neste projeto? Por exemplo: tom, termos, arquivos importantes.',
    save: 'Salvar',
    cancel: 'Cancelar',
    missing: 'Pasta não encontrada',
    saveFailed: 'Não foi possível salvar: {error}',
    pickTitle: 'Escolher uma pasta de projeto',
    consentMessage: 'Permitir que a IA leia “{name}”?',
    consentDetail:
      'Os arquivos desta pasta podem ser lidos e enviados ao provedor de IA escolhido. Arquivos ocultos, .env e arquivos de chave nunca são lidos. Remova o projeto para parar. O AGENTS.md e o .onyou/memory.md da pasta orientam a IA, então adicione apenas pastas confiáveis.',
    allow: 'Permitir',
    memoryMessage: 'Salvar esta nota na memória do projeto?',
    memoryDetail: 'A IA quer adicionar estas linhas a .onyou/memory.md em “{name}”:',
    memorySave: 'Salvar nota',
  },
  it: {
    chipNone: 'Nessun progetto',
    chipTitle: 'Cartella di progetto che l’IA può leggere',
    menuAdd: 'Aggiungi cartella di progetto…',
    menuEmpty: 'Ancora nessun progetto',
    sectionTitle: 'Progetti',
    sectionHint:
      'Cartelle che l’IA può leggere. L’AGENTS.md di ogni progetto contiene le sue istruzioni.',
    add: 'Aggiungi cartella',
    remove: 'Rimuovi',
    editInstructions: 'Modifica AGENTS.md',
    instructionsTitle: 'Istruzioni per «{name}»',
    instructionsPlaceholder:
      'Come deve lavorare l’IA in questo progetto? Ad esempio: tono, termini, file importanti.',
    save: 'Salva',
    cancel: 'Annulla',
    missing: 'Cartella non trovata',
    saveFailed: 'Impossibile salvare: {error}',
    pickTitle: 'Scegli una cartella di progetto',
    consentMessage: 'Consentire all’IA di leggere «{name}»?',
    consentDetail:
      'I file di questa cartella possono essere letti e inviati al fornitore di IA scelto. File nascosti, .env e file di chiavi non vengono mai letti. Rimuovi il progetto per interrompere. AGENTS.md e .onyou/memory.md della cartella guidano l’IA: aggiungi solo cartelle di cui ti fidi.',
    allow: 'Consenti',
    memoryMessage: 'Salvare questa nota nella memoria del progetto?',
    memoryDetail: 'L’IA vuole aggiungere queste righe a .onyou/memory.md in «{name}»:',
    memorySave: 'Salva nota',
  },
  pl: {
    chipNone: 'Brak projektu',
    chipTitle: 'Folder projektu, który AI może czytać',
    menuAdd: 'Dodaj folder projektu…',
    menuEmpty: 'Nie ma jeszcze projektów',
    sectionTitle: 'Projekty',
    sectionHint:
      'Foldery, które AI może czytać. Plik AGENTS.md każdego projektu zawiera jego instrukcje.',
    add: 'Dodaj folder',
    remove: 'Usuń',
    editInstructions: 'Edytuj AGENTS.md',
    instructionsTitle: 'Instrukcje dla „{name}”',
    instructionsPlaceholder:
      'Jak AI ma pracować w tym projekcie? Na przykład: ton, terminy, ważne pliki.',
    save: 'Zapisz',
    cancel: 'Anuluj',
    missing: 'Nie znaleziono folderu',
    saveFailed: 'Nie udało się zapisać: {error}',
    pickTitle: 'Wybierz folder projektu',
    consentMessage: 'Pozwolić AI czytać „{name}”?',
    consentDetail:
      'Pliki z tego folderu mogą być odczytywane i wysyłane do wybranego dostawcy AI. Pliki ukryte, .env i pliki kluczy nigdy nie są odczytywane. Aby przestać, usuń projekt. AGENTS.md i .onyou/memory.md w folderze kierują działaniem AI, więc dodawaj tylko zaufane foldery.',
    allow: 'Zezwól',
    memoryMessage: 'Zapisać tę notatkę w pamięci projektu?',
    memoryDetail: 'AI chce dodać te wiersze do .onyou/memory.md w „{name}”:',
    memorySave: 'Zapisz notatkę',
  },
  cs: {
    chipNone: 'Žádný projekt',
    chipTitle: 'Složka projektu, kterou AI může číst',
    menuAdd: 'Přidat složku projektu…',
    menuEmpty: 'Zatím žádné projekty',
    sectionTitle: 'Projekty',
    sectionHint:
      'Složky, které AI může číst. Soubor AGENTS.md každého projektu obsahuje jeho pokyny.',
    add: 'Přidat složku',
    remove: 'Odebrat',
    editInstructions: 'Upravit AGENTS.md',
    instructionsTitle: 'Pokyny pro „{name}“',
    instructionsPlaceholder:
      'Jak má AI v tomto projektu pracovat? Například: tón, pojmy, důležité soubory.',
    save: 'Uložit',
    cancel: 'Zrušit',
    missing: 'Složka nebyla nalezena',
    saveFailed: 'Nelze uložit: {error}',
    pickTitle: 'Vyberte složku projektu',
    consentMessage: 'Povolit AI číst „{name}“?',
    consentDetail:
      'Soubory v této složce mohou být čteny a odesílány vybranému poskytovateli AI. Skryté soubory, .env a soubory s klíči se nikdy nečtou. Pro ukončení projekt odeberte. AGENTS.md a .onyou/memory.md ve složce řídí práci AI, proto přidávejte jen složky, kterým důvěřujete.',
    allow: 'Povolit',
    memoryMessage: 'Uložit tuto poznámku do paměti projektu?',
    memoryDetail: 'AI chce přidat tyto řádky do .onyou/memory.md v „{name}“:',
    memorySave: 'Uložit poznámku',
  },
  nl: {
    chipNone: 'Geen project',
    chipTitle: 'Projectmap die de AI kan lezen',
    menuAdd: 'Projectmap toevoegen…',
    menuEmpty: 'Nog geen projecten',
    sectionTitle: 'Projecten',
    sectionHint: 'Mappen die de AI kan lezen. De AGENTS.md van elk project bevat de instructies.',
    add: 'Map toevoegen',
    remove: 'Verwijderen',
    editInstructions: 'AGENTS.md bewerken',
    instructionsTitle: 'Instructies voor ‘{name}’',
    instructionsPlaceholder:
      'Hoe moet de AI in dit project werken? Bijvoorbeeld: toon, termen, belangrijke bestanden.',
    save: 'Opslaan',
    cancel: 'Annuleren',
    missing: 'Map niet gevonden',
    saveFailed: 'Opslaan mislukt: {error}',
    pickTitle: 'Kies een projectmap',
    consentMessage: 'De AI ‘{name}’ laten lezen?',
    consentDetail:
      'Bestanden in deze map kunnen worden gelezen en naar de gekozen AI-aanbieder worden gestuurd. Verborgen bestanden, .env en sleutelbestanden worden nooit gelezen. Verwijder het project om te stoppen. AGENTS.md en .onyou/memory.md in de map sturen de AI, dus voeg alleen mappen toe die u vertrouwt.',
    allow: 'Toestaan',
    memoryMessage: 'Deze notitie in het projectgeheugen opslaan?',
    memoryDetail: 'De AI wil deze regels toevoegen aan .onyou/memory.md in ‘{name}’:',
    memorySave: 'Notitie opslaan',
  },
  ms: {
    chipNone: 'Tiada projek',
    chipTitle: 'Folder projek yang boleh dibaca AI',
    menuAdd: 'Tambah folder projek…',
    menuEmpty: 'Belum ada projek',
    sectionTitle: 'Projek',
    sectionHint: 'Folder yang boleh dibaca AI. AGENTS.md setiap projek menyimpan arahannya.',
    add: 'Tambah folder',
    remove: 'Buang',
    editInstructions: 'Edit AGENTS.md',
    instructionsTitle: 'Arahan untuk “{name}”',
    instructionsPlaceholder:
      'Bagaimana AI patut bekerja dalam projek ini? Contohnya: nada, istilah, fail yang penting.',
    save: 'Simpan',
    cancel: 'Batal',
    missing: 'Folder tidak ditemui',
    saveFailed: 'Tidak dapat menyimpan: {error}',
    pickTitle: 'Pilih folder projek',
    consentMessage: 'Benarkan AI membaca “{name}”?',
    consentDetail:
      'Fail dalam folder ini mungkin dibaca dan dihantar kepada penyedia AI yang anda pilih. Fail tersembunyi, .env dan fail kunci tidak pernah dibaca. Buang projek untuk berhenti. AGENTS.md dan .onyou/memory.md dalam folder ini membimbing AI, jadi tambah hanya folder yang anda percayai.',
    allow: 'Benarkan',
    memoryMessage: 'Simpan nota ini ke memori projek?',
    memoryDetail: 'AI mahu menambah baris ini ke .onyou/memory.md dalam “{name}”:',
    memorySave: 'Simpan nota',
  },
  he: {
    chipNone: 'ללא פרויקט',
    chipTitle: 'תיקיית פרויקט שה‑AI יכול לקרוא',
    menuAdd: 'הוספת תיקיית פרויקט…',
    menuEmpty: 'אין עדיין פרויקטים',
    sectionTitle: 'פרויקטים',
    sectionHint: 'תיקיות שה‑AI יכול לקרוא. קובץ AGENTS.md של כל פרויקט מכיל את ההנחיות שלו.',
    add: 'הוספת תיקייה',
    remove: 'הסרה',
    editInstructions: 'עריכת AGENTS.md',
    instructionsTitle: 'הנחיות עבור „{name}”',
    instructionsPlaceholder: 'איך ה‑AI צריך לעבוד בפרויקט הזה? למשל: סגנון, מונחים, קבצים חשובים.',
    save: 'שמירה',
    cancel: 'ביטול',
    missing: 'התיקייה לא נמצאה',
    saveFailed: 'השמירה נכשלה: {error}',
    pickTitle: 'בחירת תיקיית פרויקט',
    consentMessage: 'לאפשר ל‑AI לקרוא את „{name}”?',
    consentDetail:
      'קבצים בתיקייה זו עשויים להיקרא ולהישלח לספק ה‑AI שבחרת. קבצים מוסתרים, ‎.env‎ וקובצי מפתחות לעולם אינם נקראים. כדי להפסיק, הסר את הפרויקט. הקבצים AGENTS.md ו‑‎.onyou/memory.md‎ בתיקייה מכוונים את ה‑AI, לכן הוסף רק תיקיות שאתה סומך עליהן.',
    allow: 'אישור',
    memoryMessage: 'לשמור את ההערה הזו בזיכרון הפרויקט?',
    memoryDetail: 'ה‑AI רוצה להוסיף את השורות האלה ל‑‎.onyou/memory.md‎ ב„{name}”:',
    memorySave: 'שמירת הערה',
  },
  hi: {
    chipNone: 'कोई प्रोजेक्ट नहीं',
    chipTitle: 'प्रोजेक्ट फ़ोल्डर जिसे AI पढ़ सकता है',
    menuAdd: 'प्रोजेक्ट फ़ोल्डर जोड़ें…',
    menuEmpty: 'अभी कोई प्रोजेक्ट नहीं',
    sectionTitle: 'प्रोजेक्ट',
    sectionHint:
      'वे फ़ोल्डर जिन्हें AI पढ़ सकता है। हर प्रोजेक्ट की AGENTS.md में उसके निर्देश होते हैं।',
    add: 'फ़ोल्डर जोड़ें',
    remove: 'हटाएँ',
    editInstructions: 'AGENTS.md संपादित करें',
    instructionsTitle: '“{name}” के निर्देश',
    instructionsPlaceholder:
      'इस प्रोजेक्ट में AI को कैसे काम करना चाहिए? जैसे: लहजा, शब्दावली, ज़रूरी फ़ाइलें।',
    save: 'सहेजें',
    cancel: 'रद्द करें',
    missing: 'फ़ोल्डर नहीं मिला',
    saveFailed: 'सहेजा नहीं जा सका: {error}',
    pickTitle: 'प्रोजेक्ट फ़ोल्डर चुनें',
    consentMessage: 'क्या AI को “{name}” पढ़ने दें?',
    consentDetail:
      'इस फ़ोल्डर की फ़ाइलें पढ़ी जा सकती हैं और आपके चुने हुए AI प्रदाता को भेजी जा सकती हैं। छिपी फ़ाइलें, .env और की फ़ाइलें कभी नहीं पढ़ी जातीं। रोकने के लिए प्रोजेक्ट हटाएँ। फ़ोल्डर की AGENTS.md और .onyou/memory.md फ़ाइलें AI को दिशा देती हैं, इसलिए केवल भरोसेमंद फ़ोल्डर जोड़ें।',
    allow: 'अनुमति दें',
    memoryMessage: 'क्या यह नोट प्रोजेक्ट मेमोरी में सहेजें?',
    memoryDetail: 'AI “{name}” की .onyou/memory.md में ये पंक्तियाँ जोड़ना चाहता है:',
    memorySave: 'नोट सहेजें',
  },
  'zh-TW': {
    chipNone: '無專案',
    chipTitle: 'AI 可讀取的專案資料夾',
    menuAdd: '新增專案資料夾…',
    menuEmpty: '還沒有專案',
    sectionTitle: '專案',
    sectionHint: 'AI 可以讀取的資料夾。每個專案的 AGENTS.md 存放它的說明。',
    add: '新增資料夾',
    remove: '移除',
    editInstructions: '編輯 AGENTS.md',
    instructionsTitle: '「{name}」的說明',
    instructionsPlaceholder: 'AI 在這個專案裡應該怎麼做？例如語氣、術語、哪些檔案重要。',
    save: '儲存',
    cancel: '取消',
    missing: '找不到資料夾',
    saveFailed: '無法儲存：{error}',
    pickTitle: '選擇專案資料夾',
    consentMessage: '允許 AI 讀取「{name}」嗎？',
    consentDetail:
      '這個資料夾中的檔案可能會被讀取並傳送給你選擇的 AI 服務。隱藏檔案、.env 和金鑰檔案永遠不會被讀取。移除專案即可停止。資料夾中的 AGENTS.md 和 .onyou/memory.md 會影響 AI 的做法，所以只加入你信任的資料夾。',
    allow: '允許',
    memoryMessage: '要把這則筆記儲存到專案記憶嗎？',
    memoryDetail: 'AI 想把以下內容加入「{name}」的 .onyou/memory.md：',
    memorySave: '儲存筆記',
  },
  vi: {
    chipNone: 'Không có dự án',
    chipTitle: 'Thư mục dự án AI có thể đọc',
    menuAdd: 'Thêm thư mục dự án…',
    menuEmpty: 'Chưa có dự án nào',
    sectionTitle: 'Dự án',
    sectionHint: 'Các thư mục AI có thể đọc. AGENTS.md của mỗi dự án chứa hướng dẫn của nó.',
    add: 'Thêm thư mục',
    remove: 'Gỡ bỏ',
    editInstructions: 'Sửa AGENTS.md',
    instructionsTitle: 'Hướng dẫn cho “{name}”',
    instructionsPlaceholder:
      'AI nên làm việc thế nào trong dự án này? Ví dụ: giọng văn, thuật ngữ, tệp quan trọng.',
    save: 'Lưu',
    cancel: 'Hủy',
    missing: 'Không tìm thấy thư mục',
    saveFailed: 'Không thể lưu: {error}',
    pickTitle: 'Chọn thư mục dự án',
    consentMessage: 'Cho phép AI đọc “{name}”?',
    consentDetail:
      'Các tệp trong thư mục này có thể được đọc và gửi đến nhà cung cấp AI bạn chọn. Tệp ẩn, .env và tệp khóa không bao giờ được đọc. Gỡ dự án để dừng. AGENTS.md và .onyou/memory.md trong thư mục sẽ định hướng AI, vì vậy chỉ thêm những thư mục bạn tin cậy.',
    allow: 'Cho phép',
    memoryMessage: 'Lưu ghi chú này vào bộ nhớ dự án?',
    memoryDetail: 'AI muốn thêm các dòng này vào .onyou/memory.md trong “{name}”:',
    memorySave: 'Lưu ghi chú',
  },
  tr: {
    chipNone: 'Proje yok',
    chipTitle: 'Yapay zekânın okuyabileceği proje klasörü',
    menuAdd: 'Proje klasörü ekle…',
    menuEmpty: 'Henüz proje yok',
    sectionTitle: 'Projeler',
    sectionHint:
      'Yapay zekânın okuyabileceği klasörler. Her projenin AGENTS.md dosyası talimatlarını içerir.',
    add: 'Klasör ekle',
    remove: 'Kaldır',
    editInstructions: 'AGENTS.md dosyasını düzenle',
    instructionsTitle: '“{name}” için talimatlar',
    instructionsPlaceholder:
      'Yapay zekâ bu projede nasıl çalışmalı? Örneğin: üslup, terimler, önemli dosyalar.',
    save: 'Kaydet',
    cancel: 'İptal',
    missing: 'Klasör bulunamadı',
    saveFailed: 'Kaydedilemedi: {error}',
    pickTitle: 'Bir proje klasörü seçin',
    consentMessage: 'Yapay zekânın “{name}” klasörünü okumasına izin verilsin mi?',
    consentDetail:
      'Bu klasördeki dosyalar okunabilir ve seçtiğiniz yapay zekâ sağlayıcısına gönderilebilir. Gizli dosyalar, .env ve anahtar dosyaları asla okunmaz. Durdurmak için projeyi kaldırın. Klasördeki AGENTS.md ve .onyou/memory.md yapay zekâyı yönlendirir; yalnızca güvendiğiniz klasörleri ekleyin.',
    allow: 'İzin ver',
    memoryMessage: 'Bu not proje belleğine kaydedilsin mi?',
    memoryDetail:
      'Yapay zekâ “{name}” içindeki .onyou/memory.md dosyasına şu satırları eklemek istiyor:',
    memorySave: 'Notu kaydet',
  },
  hu: {
    chipNone: 'Nincs projekt',
    chipTitle: 'Projektmappa, amelyet az MI olvashat',
    menuAdd: 'Projektmappa hozzáadása…',
    menuEmpty: 'Még nincs projekt',
    sectionTitle: 'Projektek',
    sectionHint:
      'Mappák, amelyeket az MI olvashat. Minden projekt AGENTS.md fájlja tartalmazza az utasításait.',
    add: 'Mappa hozzáadása',
    remove: 'Eltávolítás',
    editInstructions: 'AGENTS.md szerkesztése',
    instructionsTitle: 'Utasítások: „{name}”',
    instructionsPlaceholder:
      'Hogyan dolgozzon az MI ebben a projektben? Például: hangnem, kifejezések, fontos fájlok.',
    save: 'Mentés',
    cancel: 'Mégse',
    missing: 'A mappa nem található',
    saveFailed: 'Nem sikerült menteni: {error}',
    pickTitle: 'Projektmappa kiválasztása',
    consentMessage: 'Engedélyezi, hogy az MI olvassa a(z) „{name}” mappát?',
    consentDetail:
      'A mappa fájljai beolvashatók és elküldhetők a választott MI-szolgáltatónak. A rejtett fájlokat, a .env és a kulcsfájlokat soha nem olvassa be. A leállításhoz távolítsa el a projektet. A mappa AGENTS.md és .onyou/memory.md fájlja irányítja az MI-t, ezért csak megbízható mappát adjon hozzá.',
    allow: 'Engedélyezés',
    memoryMessage: 'Menti ezt a jegyzetet a projekt memóriájába?',
    memoryDetail:
      'Az MI ezeket a sorokat szeretné hozzáadni a(z) „{name}” .onyou/memory.md fájljához:',
    memorySave: 'Jegyzet mentése',
  },
}

/** fill {name}-style placeholders */
export function formatProjectsLabel(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => params[key] ?? m)
}
