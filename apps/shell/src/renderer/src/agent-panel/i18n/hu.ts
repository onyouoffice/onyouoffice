import type { zh } from './zh'

export const hu = {
  title: 'Ügynök',
  toggle: 'Ügynökpanel',
  close: 'Ügynökpanel bezárása',
  agentClaude: 'Claude-ügynök',
  agentCodex: 'Codex-ügynök',
  agentLabel: 'Ügynök',
  chooseFolder: 'Mappa kiválasztása…',
  changeFolder: 'Mappa módosítása',
  noFolder: 'Válassza ki a mappát, amelyben az ügynök dolgozik.',
  intro:
    'A {agent} ezen a számítógépen fut az Ön saját bejelentkezésével, és ebben a mappában dolgozik. Mielőtt parancsot futtatna vagy fájlt módosítana, engedélyt kér.',
  introCodex:
    'A {agent} ezen a számítógépen fut az Ön saját bejelentkezésével, és ebben a mappában dolgozik. A mappában lévő fájlokat módosíthatja, a nem csak olvasó parancsok futtatása előtt pedig engedélyt kér.',
  placeholder: 'Kérje meg az ügynököt, hogy dolgozzon a mappa fájljain',
  send: 'Küldés',
  stop: 'Leállítás',
  newChat: 'Új csevegés',
  starting: 'Az ügynök indítása…',
  working: 'Folyamatban…',
  permissionAsk: 'Az ügynök engedélyt kér',
  allowOnce: 'Engedélyezés egyszer',
  deny: 'Elutasítás',
  allowed: 'Engedélyezve',
  denied: 'Elutasítva',
  dropped: 'Nincs válasz: a kör véget ért',
  toolRunning: 'Fut',
  toolDone: 'Kész',
  toolFailed: 'Sikertelen',
  stopped: 'Leállítva.',
  ended: 'Az ügynök leállt. A következő üzenete új beszélgetést indít.',
  editsNote:
    'Fájlok módosultak. A mentetlen változtatás nélküli Markdown- és HTML-lapok maguktól frissülnek; a többi dokumentumot nyissa meg újra a változások megtekintéséhez, és ne mentsen rájuk megnyitott másolatot.',
} satisfies Record<keyof typeof zh, string>
