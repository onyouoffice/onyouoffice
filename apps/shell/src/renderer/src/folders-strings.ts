import { LANGS, type Lang } from '@genoffice/i18n'

/** Home › Manage folders and Home › Cloud drives: strings these views add on top of PROJECTS_LABELS.
 * English and Korean while building; the other languages use English until the
 * release batch translation. */
export interface FoldersText {
  back: string
  on: string
  off: string
  useInChats: string
  useInChatsHint: string
  defaultFolder: string
  hasInstructions: string
  showInFinder: string
  showInExplorer: string
  showInFiles: string
  instructions: string
  instructionsHint: string
  savesTo: string
  saved: string
  missingHint: string
  readOnly: string
  empty: string
  memory: string
  files: string
  turnOnFirst: string
  memoryHint: string
  memoryCount: string
  memoryOver: string
  memoryStale: string
  hiddenFiles: string
  memoryEmpty: string
  memoryFile: string
  editAll: string
  clearAll: string
  clearConfirm: string
  delete: string
  changed: string
  undo: string
  filesHint: string
  filesCount: string
  filesTruncated: string
  notRead: string
  notReadNone: string
  andMore: string
  kinds: Record<'documents' | 'spreadsheets' | 'presentations' | 'pdf' | 'other', string>
  reasons: Record<'hidden' | 'dependency' | 'secret' | 'link', string>
  /** Manage folders' one-line way to Home › Cloud drives */
  connectCloud: string
  /** Home › Cloud drives (CloudDrivesSection) */
  cloud: {
    title: string
    hint: string
    unavailable: string
    icloud: string
    addToFolders: string
    added: string
    google: string
    googleScope: string
    configure: string
    clientIdLabel: string
    clientIdPlaceholder: string
    clientIdHint: string
    save: string
    cancel: string
    editId: string
    connect: string
    connecting: string
    connected: string
    disconnect: string
    importFile: string
    uploadFile: string
    uploading: string
    uploaded: string
    search: string
    searchPlaceholder: string
    saveTo: string
    import: string
    importing: string
    imported: string
    noFiles: string
    noEncryption: string
    exported: string
    close: string
  }
}

const en: FoldersText = {
  back: 'All folders',
  on: 'On',
  off: 'Off',
  useInChats: 'Use in chats',
  useInChatsHint: 'Chats can read the files in this folder and follow its instructions.',
  defaultFolder: 'Default save folder',
  hasInstructions: 'Has instructions',
  showInFinder: 'Show in Finder',
  showInExplorer: 'Show in File Explorer',
  showInFiles: 'Show in folder',
  instructions: 'Instructions',
  instructionsHint:
    'Rules chats follow in this folder. Saved in the folder as AGENTS.md, which coding agents such as Claude Code and Codex also read.',
  savesTo: 'Saves to {path}',
  saved: 'Saved',
  missingHint:
    'The drive may be disconnected, or the folder was moved or renamed. Its settings come back when it is found again.',
  readOnly: 'Read-only — instructions can’t be saved here',
  empty: 'No folders yet',
  memory: 'Memory',
  files: 'Files',
  turnOnFirst: 'Turn this folder on to use instructions, memory and files.',
  memoryHint:
    'Notes saved while working in this folder. A chat suggests a note, and it is kept only when you approve it. Delete anything that is wrong.',
  memoryCount: 'Notes: {n} · {chars} / {limit} characters',
  memoryOver: 'only the newest notes are used',
  memoryStale: 'A chat changed the memory meanwhile. This is the latest; nothing was lost.',
  hiddenFiles: '{n} hidden files',
  memoryEmpty: 'No notes yet. Notes you approve in chats appear here.',
  memoryFile: 'Saved in .onyou/memory.md in this folder. Leave a blank line between notes.',
  editAll: 'Edit all',
  clearAll: 'Clear all',
  clearConfirm: 'Clear every note?',
  delete: 'Delete',
  changed: 'Memory changed.',
  undo: 'Undo',
  filesHint:
    'What chats can see in this folder. They open documents, spreadsheets, presentations, PDFs and text files, and see other files by name only. Browse the files themselves in the sidebar.',
  filesCount: 'Files chats can see: {n}',
  filesTruncated: 'This folder is large: only the first 5,000 files are counted and read.',
  notRead: 'Never read ({n})',
  notReadNone: 'Nothing here is skipped.',
  andMore: 'and {n} more',
  kinds: {
    documents: 'Documents',
    spreadsheets: 'Spreadsheets',
    presentations: 'Presentations',
    pdf: 'PDFs',
    other: 'Other',
  },
  reasons: {
    hidden: 'hidden',
    dependency: 'dependency folder',
    secret: 'keys and secrets',
    link: 'link to another place',
  },
  connectCloud: 'Connect Google Drive or iCloud Drive',
  cloud: {
    title: 'Cloud drives',
    hint: 'Connect iCloud Drive or Google Drive to browse, import, and upload files.',
    unavailable: 'Cloud drives are not available in this version.',
    icloud: 'iCloud Drive',
    addToFolders: 'Add to folders',
    added: 'Added',
    google: 'Google Drive',
    googleScope: 'Only files you pick or create here (drive.file).',
    configure: 'Configure',
    clientIdLabel: 'OAuth client ID',
    clientIdPlaceholder: '1234-abc.apps.googleusercontent.com',
    clientIdHint: 'A desktop OAuth client from Google Cloud with the drive.file scope.',
    save: 'Save',
    cancel: 'Cancel',
    editId: 'Edit ID',
    connect: 'Connect Google Drive',
    connecting: 'Waiting for the browser…',
    connected: 'Connected',
    disconnect: 'Disconnect',
    importFile: 'Import file',
    uploadFile: 'Upload file',
    uploading: 'Uploading…',
    uploaded: 'Uploaded {name} to Google Drive',
    search: 'Search',
    searchPlaceholder: 'File name',
    saveTo: 'Save to',
    import: 'Import',
    importing: 'Importing…',
    imported: 'Saved to {path}',
    noFiles:
      'No files yet. With drive.file, only files uploaded or created with this app are listed: use Upload file to add one.',
    noEncryption: 'Secure storage is unavailable, so Google Drive cannot be connected.',
    exported: 'Exported to Office format',
    close: 'Close',
  },
}

const ko: FoldersText = {
  back: '모든 폴더',
  on: '켜짐',
  off: '꺼짐',
  useInChats: '채팅에서 쓰기',
  useInChatsHint: '채팅이 이 폴더의 파일을 읽고 지침을 따라요.',
  defaultFolder: '기본 저장 폴더',
  hasInstructions: '지침 있음',
  showInFinder: 'Finder에서 보기',
  showInExplorer: '파일 탐색기에서 보기',
  showInFiles: '폴더에서 보기',
  instructions: '지침',
  instructionsHint:
    '이 폴더에서 채팅이 따를 규칙이에요. 폴더 안 AGENTS.md로 저장되고, Claude Code·Codex 같은 코딩 에이전트도 이 파일을 읽어요.',
  savesTo: '{path}에 저장',
  saved: '저장했어요',
  missingHint:
    '드라이브가 분리됐거나 폴더를 옮기거나 이름을 바꿨을 수 있어요. 폴더를 다시 찾으면 설정도 돌아와요.',
  readOnly: '읽기 전용 — 여기에는 지침을 저장할 수 없어요',
  empty: '아직 폴더가 없어요',
  memory: '기억',
  files: '파일',
  turnOnFirst: '지침·기억·파일을 쓰려면 이 폴더를 켜세요.',
  memoryHint:
    '이 폴더에서 일하며 남긴 메모예요. 채팅이 메모를 제안하고, 승인한 것만 남아요. 틀린 메모는 지우세요.',
  memoryCount: '메모 {n}개 · {chars} / {limit}자',
  memoryOver: '가장 최근 메모만 쓰여요',
  memoryStale: '그사이 채팅이 기억을 바꿨어요. 최신 내용을 보여 줘요. 잃은 건 없어요.',
  hiddenFiles: '숨김 파일 {n}개',
  memoryEmpty: '아직 메모가 없어요. 채팅에서 승인한 메모가 여기에 나와요.',
  memoryFile: '이 폴더의 .onyou/memory.md에 저장돼요. 메모 사이는 빈 줄로 나눠요.',
  editAll: '전체 고치기',
  clearAll: '모두 지우기',
  clearConfirm: '메모를 모두 지울까요?',
  delete: '지우기',
  changed: '기억을 바꿨어요.',
  undo: '되돌리기',
  filesHint:
    '채팅이 이 폴더에서 볼 수 있는 파일이에요. 문서·스프레드시트·프레젠테이션·PDF·텍스트는 열어 읽고, 다른 파일은 이름만 봐요. 파일 자체는 사이드바에서 보세요.',
  filesCount: '채팅에 보이는 파일 {n}개',
  filesTruncated: '폴더가 커서 처음 5,000개 파일만 세고 읽어요.',
  notRead: '읽지 않는 것 ({n})',
  notReadNone: '빠지는 파일이 없어요.',
  andMore: '외 {n}개',
  kinds: {
    documents: '문서',
    spreadsheets: '스프레드시트',
    presentations: '프레젠테이션',
    pdf: 'PDF',
    other: '기타',
  },
  reasons: {
    hidden: '숨김',
    dependency: '의존성 폴더',
    secret: '키·비밀 파일',
    link: '다른 위치로 가는 링크',
  },
  connectCloud: 'Google Drive 또는 iCloud Drive 연결',
  cloud: {
    title: '클라우드 드라이브',
    hint: 'iCloud Drive나 Google Drive를 연결해 파일을 둘러보고 가져오고 올리세요.',
    unavailable: '이 버전에서는 클라우드 드라이브를 쓸 수 없어요.',
    icloud: 'iCloud Drive',
    addToFolders: '폴더에 추가',
    added: '추가됨',
    google: 'Google Drive',
    googleScope: '직접 고르거나 여기서 만든 파일만 (drive.file).',
    configure: '설정',
    clientIdLabel: 'OAuth 클라이언트 ID',
    clientIdPlaceholder: '1234-abc.apps.googleusercontent.com',
    clientIdHint: 'Google Cloud의 데스크톱 OAuth 클라이언트 (drive.file 범위).',
    save: '저장',
    cancel: '취소',
    editId: 'ID 수정',
    connect: 'Google Drive 연결',
    connecting: '브라우저에서 기다리는 중…',
    connected: '연결됨',
    disconnect: '연결 해제',
    importFile: '파일 가져오기',
    uploadFile: '파일 올리기',
    uploading: '올리는 중…',
    uploaded: '{name}을(를) Google Drive에 올렸어요',
    search: '검색',
    searchPlaceholder: '파일 이름',
    saveTo: '저장 위치',
    import: '가져오기',
    importing: '가져오는 중…',
    imported: '{path}에 저장했어요',
    noFiles:
      '아직 파일이 없어요. drive.file 범위에서는 이 앱으로 올리거나 만든 파일만 보여요. 파일 올리기로 추가하세요.',
    noEncryption: '보안 저장소를 쓸 수 없어 Google Drive를 연결할 수 없어요.',
    exported: 'Office 형식으로 내보냄',
    close: '닫기',
  },
}

export const FOLDERS_TEXT: Record<Lang, FoldersText> = Object.fromEntries(
  LANGS.map((lang) => [lang, lang === 'ko' ? ko : en]),
) as Record<Lang, FoldersText>
