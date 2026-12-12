import {
  OPEN_DOCUMENT_KINDS,
  OPEN_DOCUMENTS_MAX,
  type OpenDocumentKind,
} from '@genoffice/agent-core'

// A2UI 1.0 single-message subset. The host supplies the structure and owns all
// actions. Model text is data, never a component name, URL or event handler.
const catalog = 'urn:onyouoffice:answer-files:1'
export function answerSurface(surfaceId: string, suggested: OpenDocumentKind) {
  return {
    version: '1.0',
    createSurface: {
      surfaceId,
      catalogId: catalog,
      components: [
        {
          id: 'root',
          component: 'FilePicker',
          formats: [...OPEN_DOCUMENT_KINDS],
          suggested,
          limit: OPEN_DOCUMENTS_MAX,
        },
      ],
    },
  }
}

export function readPicker(message: unknown, surfaceId: string) {
  if (!message || typeof message !== 'object') return null
  const { version, createSurface: surface } = message as Partial<ReturnType<typeof answerSurface>>
  if (
    version !== '1.0' ||
    !surfaceId ||
    surface?.surfaceId !== surfaceId ||
    surface.catalogId !== catalog ||
    !Array.isArray(surface.components) ||
    surface.components.length !== 1
  )
    return null
  const picker = surface.components[0]
  if (
    picker?.id !== 'root' ||
    picker.component !== 'FilePicker' ||
    !Array.isArray(picker.formats) ||
    !picker.formats.length ||
    picker.formats.length > OPEN_DOCUMENT_KINDS.length ||
    new Set(picker.formats).size !== picker.formats.length ||
    !picker.formats.every((kind) => OPEN_DOCUMENT_KINDS.includes(kind)) ||
    !picker.formats.includes(picker.suggested) ||
    !Number.isInteger(picker.limit) ||
    picker.limit < 1 ||
    picker.limit > OPEN_DOCUMENTS_MAX
  )
    return null
  return { formats: picker.formats, suggested: picker.suggested, limit: picker.limit }
}
