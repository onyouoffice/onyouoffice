/**
 * Onyou AI screens. Every component takes its data and callbacks as props
 * (see view-model.ts) and never calls IPC; the shell adapts the client bridge.
 * Import './onyou-ai.css' (`@genoffice/ui/onyou-ai.css`) next to them.
 */
export * from './view-model'
export { ONYOU_AI_STRINGS, onyouT, type OnyouAiStringKey } from './strings-onyou-ai'
export { OnyouChooseAiCard, OnyouSignedInNote } from './OnyouChooseAiCard'
export {
  OnyouPickerSection,
  OnyouOwnAiSection,
  onyouDefaultOwnRows,
  type OnyouOwnAiRow,
} from './OnyouPickerSections'
export {
  OnyouSignInSheet,
  type OnyouSignInStep,
  type OnyouSignInError,
  type OnyouCountry,
} from './OnyouSignInSheet'
export { OnyouReceipt, OnyouBalancePill } from './OnyouReceipt'
export { OnyouUsageButton, usageTotal } from './OnyouUsage'
export { OnyouStoppedDocCard, OnyouCreditsAddedNote } from './OnyouDocumentCard'
export { OnyouEstimateCard } from './OnyouEstimateCard'
export { OnyouConsentCard } from './OnyouConsentCard'
export { OnyouPlansDialog, ONYOU_SUPPORT_EMAIL } from './OnyouPlansDialog'
export { OnyouSettingsSection, OnyouDeleteConfirm } from './OnyouSettingsSection'
export { tierName, creditsLabel } from './shared'
