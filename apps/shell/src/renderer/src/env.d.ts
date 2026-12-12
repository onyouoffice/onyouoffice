import type { WebReadApi } from '../../shared/web-read-api'
import type { CloudDriveApi } from '../../shared/cloud-drive-api'
import type { OssCatalogApi } from '../../shared/oss-catalog-api'

declare global {
  interface Window {
    /** read_url for the Shell chat (main process, SSRF-guarded) */
    onyouWebRead?: WebReadApi
    /** Home › Manage folders › Cloud drives */
    onyouCloudDrive?: CloudDriveApi
    /** Home › Plugins › open-source skills and MCP Registry connectors */
    onyouOssCatalog?: OssCatalogApi
  }
}

export {}
