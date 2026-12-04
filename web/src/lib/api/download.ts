import { getAccessToken } from './session';

/**
 * Streams a PDF from the API to the browser with the session's bearer token: a plain link
 * cannot carry the Authorization header. The API still decides who may read the document.
 * Shown inline so the browser's viewer can print it; `?download=1` saves it instead.
 */
export async function proxyPdf(path: string, download = false): Promise<Response> {
  const token = await getAccessToken();
  if (!token) return new Response('Unauthorized', { status: 401 });
  const res = await fetch(
    `${(process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '')}/api/v1${path}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    },
  );
  if (!res.ok) return new Response(null, { status: res.status });
  return new Response(res.body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': (res.headers.get('content-disposition') ?? 'attachment').replace(
        /^attachment/,
        download ? 'attachment' : 'inline',
      ),
      'Cache-Control': 'private, no-store',
    },
  });
}

const KINDS = ['invoice', 'receipt', 'credit-note'] as const;
export type DocumentKind = (typeof KINDS)[number];
export const isDocumentKind = (k: string): k is DocumentKind => (KINDS as readonly string[]).includes(k);
