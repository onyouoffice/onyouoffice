import type { zh } from './zh'

export const fr = {
  title: 'Agent',
  toggle: 'Panneau de l’agent',
  close: 'Fermer le panneau de l’agent',
  agentClaude: 'Agent Claude',
  agentCodex: 'Agent Codex',
  agentLabel: 'Agent',
  chooseFolder: 'Choisir un dossier…',
  changeFolder: 'Changer de dossier',
  noFolder: 'Choisissez le dossier dans lequel l’agent travaille.',
  intro:
    '{agent} s’exécute sur cet ordinateur avec votre propre connexion et travaille dans ce dossier. Il demande avant d’exécuter des commandes ou de modifier des fichiers.',
  introCodex:
    '{agent} s’exécute sur cet ordinateur avec votre propre connexion et travaille dans ce dossier. Il peut modifier les fichiers de ce dossier et demande avant d’exécuter des commandes qui ne sont pas en lecture seule.',
  placeholder: 'Demandez à l’agent de travailler sur les fichiers de ce dossier',
  send: 'Envoyer',
  stop: 'Arrêter',
  newChat: 'Nouvelle conversation',
  starting: 'Démarrage de l’agent…',
  working: 'Travail en cours…',
  permissionAsk: 'L’agent demande l’autorisation',
  allowOnce: 'Autoriser une fois',
  deny: 'Refuser',
  allowed: 'Autorisé',
  denied: 'Refusé',
  dropped: 'Sans réponse : le tour est terminé',
  toolRunning: 'En cours',
  toolDone: 'Terminé',
  toolFailed: 'Échec',
  stopped: 'Arrêté.',
  ended: 'L’agent s’est arrêté. Votre prochain message démarrera une nouvelle conversation.',
  editsNote:
    'Des fichiers ont été modifiés. Les onglets Markdown et HTML sans modifications non enregistrées se rafraîchissent d’eux-mêmes ; rouvrez les autres documents pour voir les changements, et évitez d’enregistrer une copie ouverte par-dessus.',
} satisfies Record<keyof typeof zh, string>
