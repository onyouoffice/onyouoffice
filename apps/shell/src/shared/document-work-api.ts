import type {
  WorkDocument,
  WorkReadRequest,
  WorkReadResult,
  WorkRenameRequest,
  WorkRenameResult,
  WorkTask,
  WorkTaskResult,
} from '@genoffice/agent-core'

/**
 * The shell chat working on the documents open beside it
 * (@genoffice/agent-core open-documents-work-skill): list and read them, and
 * hand an instruction to one document's own editor AI.
 *
 * Two legs: the shell renderer asks main (WORK channels), and main queues the
 * instruction for that tab's editor, which takes it once its AI panel can run
 * and reports how that run ended (HOSTED_RUN channels; the editor half is
 * @genoffice/ui hosted-run.ts). Main validates every tab id against the tabs
 * open in this window: the renderer never addresses a webContents itself.
 */

export const DOCUMENT_WORK_CHANNELS = {
  /** shell → main (invoke): the documents open in this window */
  list: 'home:work-list',
  /** shell → main (invoke): one document's compact readout */
  read: 'home:work-read',
  /** shell → main (invoke): run tasks on their documents' AIs; resolves when all end */
  ask: 'home:work-ask',
  /** shell → main (send): the chat stopped; give up the call's tasks */
  cancel: 'home:work-cancel',
  /** shell → main (invoke): rename one document's file (or first-save it under the name) */
  rename: 'home:work-rename',
} as const

export const HOSTED_RUN_CHANNELS = {
  /** main → editor (send): an instruction is queued for this view */
  available: 'ai:hosted-run-available',
  /** editor → main (invoke): the next instruction for the sender, taken; null when none */
  take: 'ai:take-hosted-run',
  /** editor → main (send): how the run of one taken instruction ended */
  result: 'ai:hosted-run-result',
  /** main → editor (send): the request id was given up (stop, timeout); stop its run */
  cancel: 'ai:hosted-run-cancel',
} as const

export interface DocumentWorkAskRequest {
  /** the renderer's id for this call, so a stop can cancel it */
  callId: string
  tasks: WorkTask[]
  /** the chat turn asking; main falls back to the sender's latest turn */
  turnId?: string
}

export interface DocumentWorkApi {
  workList(): Promise<WorkDocument[]>
  workRead(request: WorkReadRequest): Promise<WorkReadResult>
  workAsk(request: DocumentWorkAskRequest): Promise<WorkTaskResult[]>
  workCancel(callId: string): void
  /** absent in hosts without the rename channel */
  workRename?(request: WorkRenameRequest): Promise<WorkRenameResult>
}
