import { getAccessToken } from './session';

/**
 * Streams a PDF from the API to the browser with the session's bearer token: a plain link
 * cannot carry the Authorization header. The API still decides who may read the document.
 * Opens inline in the browser's PDF viewer by default; `?download=1` forces an attachment.
 */
export async function proxyPdf(path: string, attachment = false): Promise<Response> {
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
  const rawName =
    named ??
    `${path
      .split('/')
      .pop()
      ?.replace(/\.pdf$/i, '')}.pdf`;
  const filename = rawName.toLowerCase().endsWith('.pdf') ? rawName : `${rawName}.pdf`;
  const bytes = await res.arrayBuffer();
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${attachment ? 'attachment' : 'inline'}; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Content-Length': String(bytes.byteLength),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}

const KINDS = ['invoice', 'receipt', 'credit-note'] as const;
export type DocumentKind = (typeof KINDS)[number];
export const isDocumentKind = (k: string): k is DocumentKind => (KINDS as readonly string[]).includes(k);
