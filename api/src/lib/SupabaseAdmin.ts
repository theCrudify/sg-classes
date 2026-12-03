import { AppError } from '../core/errors/AppError.js';

/**
 * The Supabase Auth Admin API over fetch, with the service-role key (server-side only; never in
 * web/). Accounts are created here because there is no self sign-up (D10).
 */
export interface ISupabaseAdmin {
  createUser(email: string, password: string, fullName: string): Promise<string>;
  setPassword(userId: string, password: string): Promise<void>;
  setBanned(userId: string, banned: boolean): Promise<void>;
}

export class SupabaseAdmin implements ISupabaseAdmin {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  private async call(path: string, method: string, body: unknown): Promise<Record<string, unknown>> {
    if (!this.serviceKey)
      throw new AppError('INTERNAL', 'Account management is not configured on this server.');
    const res = await fetch(`${this.url.replace(/\/$/, '')}/auth/v1/admin/${path}`, {
      method,
      headers: {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.status === 422 && /registered|exists/i.test(String(json.msg ?? json.message ?? ''))) {
      throw new AppError('VALIDATION_FAILED', 'An account with this email already exists.', {
        fieldErrors: { 'body.email': ['An account with this email already exists.'] },
      });
    }
    if (!res.ok) throw new AppError('INTERNAL', 'The account service did not accept the change.');
    return json;
  }

  async createUser(email: string, password: string, fullName: string): Promise<string> {
    const user = await this.call('users', 'POST', {
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    return String(user.id);
  }

  async setPassword(userId: string, password: string): Promise<void> {
    await this.call(`users/${userId}`, 'PUT', { password });
  }

  /** A ban stops new sign-ins at the provider; the API also refuses inactive profiles. */
  async setBanned(userId: string, banned: boolean): Promise<void> {
    await this.call(`users/${userId}`, 'PUT', { ban_duration: banned ? '876000h' : 'none' });
  }
}
