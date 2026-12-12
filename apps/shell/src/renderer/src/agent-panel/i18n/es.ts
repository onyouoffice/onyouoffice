import type { zh } from './zh'

export const es = {
  title: 'Agente',
  toggle: 'Panel del agente',
  close: 'Cerrar el panel del agente',
  agentCodex: 'Agente Codex',
  chooseFolder: 'Elegir una carpeta…',
  changeFolder: 'Cambiar la carpeta',
  noFolder: 'Elige la carpeta en la que trabaja el agente.',
  introCodex:
    '{agent} se ejecuta en este equipo con tu propio inicio de sesión y trabaja en esta carpeta. Puede modificar los archivos de esta carpeta y pregunta antes de ejecutar comandos que no sean de solo lectura.',
  placeholder: 'Pide al agente que trabaje con los archivos de esta carpeta',
  send: 'Enviar',
  stop: 'Detener',
  newChat: 'Nueva conversación',
  starting: 'Iniciando el agente…',
  working: 'Trabajando…',
  permissionAsk: 'El agente pide permiso',
  allowOnce: 'Permitir una vez',
  deny: 'Denegar',
  allowed: 'Permitido',
  denied: 'Denegado',
  dropped: 'Sin respuesta: el turno terminó',
  toolRunning: 'En curso',
  toolDone: 'Hecho',
  toolFailed: 'Error',
  stopped: 'Detenido.',
  ended: 'El agente se detuvo. Tu próximo mensaje iniciará una conversación nueva.',
  editsNote:
    'Se modificaron archivos. Las pestañas de Markdown y HTML sin cambios sin guardar se actualizan solas; vuelve a abrir los demás documentos para ver los cambios y evita guardar encima una copia abierta.',
} satisfies Record<keyof typeof zh, string>
