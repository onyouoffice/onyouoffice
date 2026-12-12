/**
 * Home › Manage folders › Cloud drives. iCloud Drive is a local folder the
 * user can add in one click; Google Drive is reached with the drive.file
 * scope (only files the user picks or this app created). Types only: the
 * cloud-drive core is main-process code.
 */

export const CLOUD_DRIVE_CHANNELS = {
  status: 'onyou:cloud-drive:status',
  addICloudFolder: 'onyou:cloud-drive:add-icloud',
  setGoogleClientId: 'onyou:cloud-drive:set-google-client-id',
  connectGoogle: 'onyou:cloud-drive:connect-google',
  disconnectGoogle: 'onyou:cloud-drive:disconnect-google',
  listGoogleFiles: 'onyou:cloud-drive:list-google-files',
  importGoogleFile: 'onyou:cloud-drive:import-google-file',
  uploadGoogleFile: 'onyou:cloud-drive:upload-google-file',
  addMountedDrive: 'onyou:cloud-drive:add-mounted',
} as const

export type CloudProviderKind = 'google-drive' | 'icloud' | 'onedrive' | 'dropbox'

/**
 * A cloud drive's folder that its desktop client keeps synced on this
 * computer (Google Drive for desktop, iCloud Drive, OneDrive, Dropbox). It is
 * added to the folder list as is: no sign-in, nothing copied.
 */
export interface MountedCloudDrive {
  /** stable, opaque main-issued id, e.g. 'icloud' or 'cloudstorage:google-drive:3f9a1c0b7d2e' (never the folder name) */
  id: string
  provider: CloudProviderKind
  /** clean brand label without account names or email addresses, e.g. 'Google Drive' */
  label: string
  /** concise subtitle, e.g. 'Local cloud folder · My Drive' or 'Local cloud folder' */
  subtitle: string
  path: string
  added: boolean
}

export interface CloudDriveStatus {
  icloud: { available: boolean; path?: string; added: boolean }
  google: {
    configured: boolean
    clientId?: string
    /** the client id comes from the environment and cannot be edited here */
    fromEnv?: boolean
    connected: boolean
    email?: string
    /** the OS keychain can encrypt tokens; without it Google Drive stays off */
    encryptionAvailable: boolean
  }
  /** synced cloud folders found on this computer */
  mounts: readonly MountedCloudDrive[]
}

export interface CloudDriveFile {
  id: string
  name: string
  mimeType: string
  modifiedTime?: string
  size?: number
  /** Google Docs / Sheets / Slides: exported to docx / xlsx / pptx on import */
  isWorkspace: boolean
}

export type CloudDriveResult<T = object> = ({ ok: true } & T) | { ok: false; message: string }

export interface CloudDriveApi {
  status(): Promise<CloudDriveStatus>
  /** adds the iCloud Drive folder to the folder list; the folder stays where it is */
  addICloudFolder(): Promise<CloudDriveResult<{ path: string; added: boolean }>>
  /** saves (or, with an empty string, clears) the Google OAuth client id */
  setGoogleClientId(clientId: string): Promise<CloudDriveResult>
  /** runs the browser sign-in (PKCE, loopback redirect) */
  connectGoogle(): Promise<CloudDriveResult>
  disconnectGoogle(): Promise<CloudDriveResult>
  listGoogleFiles(query?: string): Promise<CloudDriveResult<{ files: CloudDriveFile[] }>>
  /** downloads (or exports) one Drive file into a folder on the folder list */
  importGoogleFile(input: {
    fileId: string
    targetFolder: string
  }): Promise<CloudDriveResult<{ localPath: string }>>
  /**
   * picks a local file and uploads it to Drive (up to 50 MB). Under drive.file
   * a file uploaded here is one the app may list and import again.
   */
  uploadGoogleFile(): Promise<
    CloudDriveResult<{ id: string; name: string }> | { ok: false; cancelled: true }
  >
  /**
   * adds a detected synced cloud folder (by the id from status().mounts) to
   * the folder list; the main process looks the path up again itself
   */
  addMountedDrive(id: string): Promise<CloudDriveResult<{ path: string; added: boolean }>>
}
