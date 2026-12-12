import type { zh } from './zh'

export const en = {
  title: 'Agent',
  toggle: 'Agent panel',
  close: 'Close the agent panel',
  agentCodex: 'Codex agent',
  chooseFolder: 'Choose a folder…',
  changeFolder: 'Change the folder',
  noFolder: 'Choose the folder the agent works in.',
  introCodex:
    'The {agent} runs on this computer with your own sign-in and works in this folder. It can change files in this folder and asks before it runs commands that are not read-only.',
  placeholder: 'Ask the agent to work on the files in this folder',
  send: 'Send',
  stop: 'Stop',
  newChat: 'New chat',
  starting: 'Starting the agent…',
  working: 'Working…',
  permissionAsk: 'The agent asks to',
  allowOnce: 'Allow once',
  deny: 'Deny',
  allowed: 'Allowed',
  denied: 'Denied',
  dropped: 'Not answered: the turn ended',
  toolRunning: 'Running',
  toolDone: 'Done',
  toolFailed: 'Failed',
  stopped: 'Stopped.',
  ended: 'The agent stopped. Your next message starts a new conversation.',
  editsNote:
    'Files were changed. Markdown and HTML tabs without unsaved changes refresh on their own; reopen other documents to see the changes, and avoid saving an open copy over them.',
} satisfies Record<keyof typeof zh, string>
