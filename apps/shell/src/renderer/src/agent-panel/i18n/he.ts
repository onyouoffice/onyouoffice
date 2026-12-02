import type { zh } from './zh'

export const he = {
  title: 'סוכן',
  toggle: 'חלונית הסוכן',
  close: 'סגירת חלונית הסוכן',
  agentClaude: 'סוכן Claude',
  agentCodex: 'סוכן Codex',
  agentLabel: 'סוכן',
  chooseFolder: 'בחירת תיקייה…',
  changeFolder: 'החלפת תיקייה',
  noFolder: 'בחרו את התיקייה שבה הסוכן יעבוד.',
  intro:
    '{agent} פועל במחשב הזה עם ההתחברות שלכם ועובד בתיקייה הזו. הוא שואל לפני שהוא מריץ פקודות או משנה קבצים.',
  introCodex:
    '{agent} פועל במחשב הזה עם ההתחברות שלכם ועובד בתיקייה הזו. הוא יכול לשנות קבצים בתיקייה הזו, ושואל לפני שהוא מריץ פקודות שאינן לקריאה בלבד.',
  placeholder: 'בקשו מהסוכן לעבוד על הקבצים בתיקייה הזו',
  send: 'שליחה',
  stop: 'עצירה',
  newChat: 'שיחה חדשה',
  starting: 'הסוכן מופעל…',
  working: 'בעבודה…',
  permissionAsk: 'הסוכן מבקש רשות',
  allowOnce: 'אישור חד-פעמי',
  deny: 'דחייה',
  allowed: 'אושר',
  denied: 'נדחה',
  dropped: 'לא נענה: התור הסתיים',
  toolRunning: 'פועל',
  toolDone: 'הושלם',
  toolFailed: 'נכשל',
  stopped: 'נעצר.',
  ended: 'הסוכן נעצר. ההודעה הבאה שלכם תתחיל שיחה חדשה.',
  editsNote:
    'קבצים השתנו. כרטיסיות Markdown ו-HTML ללא שינויים שלא נשמרו מתרעננות מעצמן; פתחו מחדש מסמכים אחרים כדי לראות את השינויים, והימנעו משמירת עותק פתוח מעליהם.',
} satisfies Record<keyof typeof zh, string>
