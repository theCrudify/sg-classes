import { isDocumentKind, proxyPdf } from '@/lib/api/download';

export async function GET(req: Request, { params }: { params: Promise<{ kind: string; slug: string[] }> }) {
  const { kind, slug } = await params;
  const raw = slug[0] ?? '';
  const id = raw.replace(/\.pdf$/i, '');
  if (!isDocumentKind(kind) || !/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  return proxyPdf(`/documents/${kind}/${id}.pdf`, new URL(req.url).searchParams.get('download') === '1');
}
