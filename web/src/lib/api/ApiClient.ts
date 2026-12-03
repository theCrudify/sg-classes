import createClient, { type Client } from 'openapi-fetch';
import type { paths } from './schema';

export interface ApiErrorBody {
  code: string;
  message: string;
  details: Record<string, unknown>;
}

/** An API error with its A8 code; the web app translates the code, never the message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorBody,
  ) {
    super(body.message);
  }
  get code(): string {
    return this.body.code;
  }
}

type Result<T> = { data?: T; error?: unknown; response: Response };

/**
 * The only code that knows the API's URL and headers (C9 repository layer). Typed from
 * api/openapi.json; every non-2xx becomes an ApiError.
 */
export class ApiClient {
  readonly http: Client<paths>;

  constructor(baseUrl: string, accessToken: string | undefined) {
    this.http = createClient<paths>({
      baseUrl: `${baseUrl.replace(/\/$/, '')}/api/v1`,
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      cache: 'no-store',
    });
  }

  /** Unwraps an openapi-fetch result or throws ApiError. */
  static async unwrap<T>(promise: Promise<Result<T>>): Promise<T> {
    const { data, error, response } = await promise;
    if (response.ok && data !== undefined) return data;
    const body = (error as { error?: ApiErrorBody } | undefined)?.error;
    throw new ApiError(
      response.status,
      body ?? { code: 'INTERNAL', message: response.statusText, details: {} },
    );
  }
}
