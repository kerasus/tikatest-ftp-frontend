import BaseAPI from './BaseAPI'

export type HealthCheckStatus = 'ok' | 'warning' | 'failed' | 'crashed'

export interface UsedDiskSpaceMeta {
  disk_space_used_percentage: number
  used_gb?: number
  free_gb?: number
  total_gb?: number
  source?: string
  scanned_path?: string
}

export interface DatabaseMeta {
  connection_name: string
  database_name?: string
  version?: string
  size_mb?: string
}

export interface DebugModeMeta {
  actual: boolean
  expected: boolean
}

export interface OpcacheMeta {
  enabled: boolean
  hit_rate?: number
  cached_scripts?: number
  memory_used_mb?: number
}

export interface DatabasePingMeta {
  latency_ms: number
}

export interface SslCertificateMeta {
  domain: string
  days_until_expiration?: number
}

export type HealthCheckGenericMeta = Record<string, unknown> | unknown[]

export type StoredCheckResult =
  | {
      name: 'UsedDiskSpace'
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: UsedDiskSpaceMeta
    }
  | {
      name: 'Database'
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: DatabaseMeta
    }
  | {
      name: 'DebugMode'
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: DebugModeMeta
    }
  | {
      name: 'OptimizedApp'
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: HealthCheckGenericMeta
    }
  | {
      name: 'Opcache'
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: OpcacheMeta
    }
  | {
      name: 'DatabasePing'
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: DatabasePingMeta
    }
  | {
      name: 'SslCertificate'
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: SslCertificateMeta
    }
  | {
      name: string
      label: string
      notificationMessage: string
      shortSummary: string
      status: HealthCheckStatus
      meta: HealthCheckGenericMeta
    }

export interface HealthCheckResponse {
  finishedAt: string
  storedCheckResults: StoredCheckResult[]
}

export interface ClearTempUploadsResponse {
  deleted_files: number
  deleted_directories: number
  message: string
}

export interface RunOptimizeResponse {
  message: string
  output: string
}

export default class HostHealthAPI extends BaseAPI<Record<string, unknown>> {
  constructor () {
    super('/host-health')
    this.defaultObject = {}
    this.endpoints = {
      ...this.endpoints,
      optimize: `${this.baseEndpoint}/optimize`,
      clearTempUploads: `${this.baseEndpoint}/temp-uploads`
    }
  }

  async getHealth (forceRefresh = false): Promise<HealthCheckResponse> {
    const response = await this.getAxiosInstanceWithToken().get<HealthCheckResponse>(
      this.endpoints.base,
      {
        params: forceRefresh ? { refresh: 1 } : undefined
      }
    )

    return response.data
  }

  async runOptimize (): Promise<RunOptimizeResponse> {
    const response = await this.getAxiosInstanceWithToken().post<RunOptimizeResponse>(
      this.endpoints.optimize
    )

    return response.data
  }

  async clearTempUploads (): Promise<ClearTempUploadsResponse> {
    const response = await this.getAxiosInstanceWithToken().delete<ClearTempUploadsResponse>(
      this.endpoints.clearTempUploads
    )

    return response.data
  }
}

export const hostHealthAPI = new HostHealthAPI()
