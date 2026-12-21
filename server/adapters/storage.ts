import { GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { IntegrationServiceStatus } from '../../src/shared/contracts.ts';

/**
 * S3-Compatible Object Storage Adapter (TDS v1.0 Section 1.1).
 * Uses @aws-sdk/client-s3 with forcePathStyle: true for Supabase Storage / MinIO / S3.
 * Falls back cleanly to SIMULATED_DEV when S3_* env vars are absent.
 */
export class StorageAdapter {
  private lastCheckedAt: string | null = null;
  private lastLatencyMs: number | null = null;
  private lastError: string | null = null;
  private lastConnected = false;

  private getConfig() {
    const endpoint = (process.env.S3_ENDPOINT ?? '').trim();
    const bucket = (process.env.S3_BUCKET ?? '').trim();
    const accessKey = (process.env.S3_ACCESS_KEY ?? '').trim();
    const secretKey = (process.env.S3_SECRET_KEY ?? '').trim();
    const region = (process.env.S3_REGION ?? 'local').trim() || 'local';
    const missingEnvVars: string[] = [];
    if (!endpoint) missingEnvVars.push('S3_ENDPOINT');
    if (!bucket) missingEnvVars.push('S3_BUCKET');
    if (!accessKey) missingEnvVars.push('S3_ACCESS_KEY');
    if (!secretKey) missingEnvVars.push('S3_SECRET_KEY');
    const configured = missingEnvVars.length === 0;
    return { endpoint, bucket, accessKey, secretKey, region, missingEnvVars, configured };
  }

  public isLiveConfigured(): boolean {
    return this.getConfig().configured;
  }

  private createClient() {
    const cfg = this.getConfig();
    if (!cfg.configured) return null;
    return {
      cfg,
      client: new S3Client({
        region: cfg.region,
        endpoint: cfg.endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: cfg.accessKey,
          secretAccessKey: cfg.secretKey,
        },
      }),
    };
  }

  public async ping(): Promise<{
    ok: boolean;
    mode: 'LIVE' | 'SIMULATED_DEV';
    healthState: 'CONNECTED' | 'DISCONNECTED' | 'DEVELOPMENT_MODE';
    latencyMs: number | null;
    message: string;
  }> {
    this.lastCheckedAt = new Date().toISOString();
    const built = this.createClient();
    if (!built) {
      this.lastConnected = false;
      this.lastLatencyMs = null;
      this.lastError = null;
      return {
        ok: true,
        mode: 'SIMULATED_DEV',
        healthState: 'DEVELOPMENT_MODE',
        latencyMs: null,
        message: 'S3_* belum dikonfigurasi; metadata aset dikelola lokal dalam mode SIMULATED_DEV.',
      };
    }

    const started = Date.now();
    try {
      await built.client.send(new HeadBucketCommand({ Bucket: built.cfg.bucket }));
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      this.lastConnected = true;
      this.lastError = null;
      return {
        ok: true,
        mode: 'LIVE',
        healthState: 'CONNECTED',
        latencyMs: this.lastLatencyMs,
        message: `Koneksi S3 bucket "${built.cfg.bucket}" terverifikasi (${this.lastLatencyMs} ms).`,
      };
    } catch (err) {
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      this.lastConnected = false;
      this.lastError = err instanceof Error ? err.message : 'Gagal menghubungi endpoint S3.';
      return {
        ok: false,
        mode: 'LIVE',
        healthState: 'DISCONNECTED',
        latencyMs: this.lastLatencyMs,
        message: `Verifikasi S3 bucket gagal: ${this.lastError}`,
      };
    }
  }

  public async uploadObject(params: { key: string; body: Buffer | string; contentType: string }) {
    const built = this.createClient();
    if (!built) {
      throw new Error('S3_NOT_CONFIGURED: Object Storage belum dikonfigurasi.');
    }
    await built.client.send(
      new PutObjectCommand({
        Bucket: built.cfg.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
      })
    );
    return { bucket: built.cfg.bucket, key: params.key };
  }

  public async getObjectBytes(key: string): Promise<Uint8Array> {
    const built = this.createClient();
    if (!built) {
      throw new Error('S3_NOT_CONFIGURED: Object Storage belum dikonfigurasi.');
    }
    const res = await built.client.send(
      new GetObjectCommand({
        Bucket: built.cfg.bucket,
        Key: key,
      })
    );
    if (!res.Body) return new Uint8Array();
    return res.Body.transformToByteArray();
  }

  public getStatus(): IntegrationServiceStatus {
    const cfg = this.getConfig();
    let endpointSummary: string | null = null;
    if (cfg.endpoint && cfg.bucket) {
      try {
        endpointSummary = `${new URL(cfg.endpoint).host}/${cfg.bucket}`;
      } catch {
        endpointSummary = cfg.bucket;
      }
    }
    return {
      name: 'Object Storage (S3-Compatible)',
      configured: cfg.configured,
      connected: cfg.configured ? this.lastConnected : false,
      mode: cfg.configured ? 'LIVE' : 'SIMULATED_DEV',
      healthState: cfg.configured ? (this.lastConnected ? 'CONNECTED' : 'DISCONNECTED') : 'DEVELOPMENT_MODE',
      requiredEnvVars: ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY', 'S3_SECRET_KEY'],
      missingEnvVars: cfg.missingEnvVars,
      endpointSummary,
      lastCheckedAt: this.lastCheckedAt,
      lastLatencyMs: this.lastLatencyMs,
      lastError: this.lastError,
      detail: cfg.configured
        ? this.lastConnected
          ? `Terhubung ke bucket "${cfg.bucket}" (${endpointSummary}).`
          : `Bucket "${cfg.bucket}" terkonfigurasi, namun koneksi S3 belum terverifikasi atau gagal.`
        : 'S3_ENDPOINT / S3_BUCKET / kredensial S3 belum lengkap. Metadata aset dikelola secara lokal dalam mode SIMULATED_DEV.',
    };
  }
}

export const storageAdapter = new StorageAdapter();
