import type { AgentSkill } from './skill'
import type { AgentToolDef } from './types'

/**
 * The way out of a direct run. The shell's chat column passes a typed message
 * straight to the document in front (no chat model turn before it), so the
 * editor AI is the first to find out that the request is not about its
 * document alone. With this tool it hands the request back, and the chat's
 * own model, which sees every open document, takes it over.
 *
 * The tool exists only while a direct run is in flight: in every other run
 * the skill has no tools, so nothing about those runs changes.
 */

export const HAND_BACK_TOOL = 'hand_back_to_chat'

export type HandBackAnswer =
  /** the request went back; this run is being stopped */
  | 'accepted'
  /** this run already changed the document: the request stays here */
  | 'changed'
  /** no direct run is in flight */
  | 'unavailable'

export interface HandBackDeps {
  /** a direct run is in flight (read before every model request) */
  active(): boolean
  /** hand the request back with the reason, in a few words */
  handBack(reason: string): HandBackAnswer
}

const TOOL: AgentToolDef = {
  name: HAND_BACK_TOOL,
  description:
    'The reader typed this request in the app chat, and it came to you because this document is ' +
    'the one in front. Call this INSTEAD of answering when the request cannot be done inside ' +
    'this document: it needs another open document or tab, a file you cannot read from here, a ' +
    'new document of another kind (a Word document, slides, a PDF), or several documents at ' +
    'once. The chat assistant, which can see every open document, then takes the request ' +
    'over. Call it as soon as you see this, before changing anything, and never for work this ' +
    'document and your own tools can do.',
  inputSchema: {
    type: 'object',
    properties: {
      reason: {
        type: 'string',
        description: 'What the request needs that this document cannot give, in a few words.',
      },
    },
    required: ['reason'],
  },
}

/**
 * Rides on the reader's message in a direct run. The tool description alone
 * is easy to pass over: an editor AI that cannot reach another tab tends to
 * say so and ask for the missing figure instead of giving the request back.
 * The message stays in the editor's history, where a later run has no such
 * tool, so the note binds itself to its own message.
 */
const CONTEXT =
  '[About this one message]\n' +
  'The reader typed it in the app chat beside this document, and it reached you unchanged. ' +
  'This note is about this message only, not about earlier or later ones. If this message ' +
  'needs anything outside this document (another open tab or document, a file you cannot ' +
  'read, a new document of another kind), do not answer that you cannot and do not ask the ' +
  `reader for the missing part: call ${HAND_BACK_TOOL} for it, and the chat assistant, which ` +
  'sees every open document, takes it over.'

export function createHandBackSkill(deps: HandBackDeps): AgentSkill {
  return {
    id: 'hand-back',
    systemPrompt: '',
    buildContext: () => (deps.active() ? CONTEXT : ''),
    get tools() {
      return deps.active() ? [TOOL] : []
    },
    executeTool: async (call) => {
      const reason =
        typeof call.input.reason === 'string' ? call.input.reason.trim().slice(0, 300) : ''
      const answer = deps.handBack(reason)
      if (answer === 'accepted') {
        return {
          // Stays in this editor's history, so it states what happened and
          // gives no order: "call no more tools" would be read again by every
          // later run. The run is stopped from outside right after.
          output: 'The chat assistant took this one request over. Nothing here was changed.',
          summary: 'Handed back to the chat',
        }
      }
      if (answer === 'changed') {
        return {
          output:
            'You have already changed this document in this run, so the request stays with ' +
            'you. Finish what can be done here, and say in your reply what is left for the ' +
            'reader to ask for separately.',
          isError: true,
          summary: 'Kept the request',
        }
      }
      return {
        output: 'Not available in this run. Answer the request yourself.',
        isError: true,
        summary: 'Kept the request',
      }
    },
  }
}
