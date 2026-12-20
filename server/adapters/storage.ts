/**
 * S3-Compatible Object Storage Abstraction (TDS v1.0 Section 1.1).
 * Preserves contract without hardcoding vendor SDKs before provider selection.
 */
export class StorageAdapter {
  private readonly endpoint: string;
  private readonly bucket: string;

  constructor() {
    this.endpoint = (process.env.S3_ENDPOINT ?? '').trim();
    this.bucket = (process.env.S3_BUCKET ?? '').trim();
  }

  public getStatus() {
    const endpoint = (process.env.S3_ENDPOINT ?? '').trim();
    const bucket = (process.env.S3_BUCKET ?? '').trim();
    const accessKey = (process.env.S3_ACCESS_KEY ?? '').trim();
    const secretKey = (process.env.S3_SECRET_KEY ?? '').trim();
    const missingEnvVars: string[] = [];
    if (!endpoint) missingEnvVars.push('S3_ENDPOINT');
    if (!bucket) missingEnvVars.push('S3_BUCKET');
    if (!accessKey) missingEnvVars.push('S3_ACCESS_KEY');
    if (!secretKey) missingEnvVars.push('S3_SECRET_KEY');
    const configured = missingEnvVars.length === 0;
    let endpointSummary: string | null = null;
    if (endpoint && bucket) {
      try {
        endpointSummary = `${new URL(endpoint).host}/${bucket}`;
      } catch {
        endpointSummary = bucket;
      }
    }
    return {
      name: 'Object Storage (S3-Compatible)',
      configured,
      connected: false,
      mode: configured ? ('LIVE' as const) : ('SIMULATED_DEV' as const),
      healthState: configured ? ('DISCONNECTED' as const) : ('DEVELOPMENT_MODE' as const),
      requiredEnvVars: ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY', 'S3_SECRET_KEY'],
      missingEnvVars,
      endpointSummary,
      lastCheckedAt: null,
      lastLatencyMs: null,
      lastError: configured ? 'Verifikasi konektivitas S3 SDK belum dijalankan.' : null,
      detail: configured
        ? `Bucket "${bucket}" terkonfigurasi untuk aset kreatif dan arsip dokumen.`
        : 'S3_ENDPOINT / S3_BUCKET / kredensial S3 belum lengkap. Metadata aset dikelola secara lokal dalam mode SIMULATED_DEV.',
    };
  }
}

export const storageAdapter = new StorageAdapter();
