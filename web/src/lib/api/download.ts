import { getAccessToken } from './session';

/**
 * Streams a PDF from the API to the browser with the session's bearer token: a plain link
 * cannot carry the Authorization header. The API still decides who may read the document.
 * Saved as a file by default; `?view=1` shows it in the browser's viewer to print.
 */
export async function proxyPdf(path: string, view = false): Promise<Response> {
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
  // The API names the file (invoice-INV-2026-00001.pdf); fall back to the URL's last segment.
  const named = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1];
  const filename =
    named ??
    `${path
      .split('/')
      .pop()
      ?.replace(/\.pdf$/, '')}.pdf`;
  const length = res.headers.get('content-length');
  return new Response(res.body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${view ? 'inline' : 'attachment'}; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      ...(length ? { 'Content-Length': length } : {}),
      'Cache-Control': 'private, no-store',
    },
  });
}

const KINDS = ['invoice', 'receipt', 'credit-note'] as const;
export type DocumentKind = (typeof KINDS)[number];
export const isDocumentKind = (k: string): k is DocumentKind => (KINDS as readonly string[]).includes(k);
