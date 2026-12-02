import type { zh } from './zh'

export const de = {
  title: 'Agent',
  toggle: 'Agentenbereich',
  close: 'Agentenbereich schließen',
  agentClaude: 'Claude-Agent',
  agentCodex: 'Codex-Agent',
  agentLabel: 'Agent',
  chooseFolder: 'Ordner wählen…',
  changeFolder: 'Ordner wechseln',
  noFolder: 'Wählen Sie den Ordner, in dem der Agent arbeitet.',
  intro:
    'Der {agent} läuft auf diesem Computer mit Ihrer eigenen Anmeldung und arbeitet in diesem Ordner. Er fragt nach, bevor er Befehle ausführt oder Dateien ändert.',
  introCodex:
    'Der {agent} läuft auf diesem Computer mit Ihrer eigenen Anmeldung und arbeitet in diesem Ordner. Er kann Dateien in diesem Ordner ändern und fragt nach, bevor er Befehle ausführt, die nicht nur lesen.',
  placeholder: 'Bitten Sie den Agenten, mit den Dateien in diesem Ordner zu arbeiten',
  send: 'Senden',
  stop: 'Stoppen',
  newChat: 'Neue Unterhaltung',
  starting: 'Agent wird gestartet…',
  working: 'Wird bearbeitet…',
  permissionAsk: 'Der Agent bittet um Erlaubnis',
  allowOnce: 'Einmal erlauben',
  deny: 'Ablehnen',
  allowed: 'Erlaubt',
  denied: 'Abgelehnt',
  dropped: 'Nicht beantwortet: Der Durchgang ist beendet',
  toolRunning: 'Läuft',
  toolDone: 'Fertig',
  toolFailed: 'Fehlgeschlagen',
  stopped: 'Gestoppt.',
  ended: 'Der Agent wurde beendet. Ihre nächste Nachricht startet eine neue Unterhaltung.',
  editsNote:
    'Dateien wurden geändert. Markdown- und HTML-Tabs ohne ungespeicherte Änderungen werden von selbst aktualisiert; öffnen Sie andere Dokumente erneut, um die Änderungen zu sehen, und speichern Sie keine offene Kopie darüber.',
} satisfies Record<keyof typeof zh, string>
