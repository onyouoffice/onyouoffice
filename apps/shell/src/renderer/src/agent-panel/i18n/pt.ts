import type { zh } from './zh'

export const pt = {
  title: 'Agente',
  toggle: 'Painel do agente',
  close: 'Fechar o painel do agente',
  agentClaude: 'Agente Claude',
  agentCodex: 'Agente Codex',
  agentLabel: 'Agente',
  chooseFolder: 'Escolher uma pasta…',
  changeFolder: 'Trocar a pasta',
  noFolder: 'Escolha a pasta em que o agente trabalha.',
  intro:
    '{agent} é executado neste computador com o seu próprio login e trabalha nesta pasta. Ele pergunta antes de executar comandos ou alterar arquivos.',
  introCodex:
    '{agent} é executado neste computador com o seu próprio login e trabalha nesta pasta. Ele pode alterar os arquivos desta pasta e pergunta antes de executar comandos que não sejam somente leitura.',
  placeholder: 'Peça ao agente para trabalhar nos arquivos desta pasta',
  send: 'Enviar',
  stop: 'Parar',
  newChat: 'Nova conversa',
  starting: 'Iniciando o agente…',
  working: 'Trabalhando…',
  permissionAsk: 'O agente pede permissão',
  allowOnce: 'Permitir uma vez',
  deny: 'Negar',
  allowed: 'Permitido',
  denied: 'Negado',
  dropped: 'Sem resposta: o turno terminou',
  toolRunning: 'Em execução',
  toolDone: 'Concluído',
  toolFailed: 'Falhou',
  stopped: 'Parado.',
  ended: 'O agente parou. Sua próxima mensagem inicia uma nova conversa.',
  editsNote:
    'Arquivos foram alterados. Abas de Markdown e HTML sem alterações não salvas são atualizadas sozinhas; reabra os outros documentos para ver as alterações e evite salvar uma cópia aberta por cima deles.',
} satisfies Record<keyof typeof zh, string>
