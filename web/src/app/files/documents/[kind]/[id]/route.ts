import { isDocumentKind, proxyPdf } from '@/lib/api/download';

export async function GET(req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id: raw } = await params;
  const id = raw.replace(/\.pdf$/i, '');
  if (!isDocumentKind(kind) || !/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  return proxyPdf(`/documents/${kind}/${id}.pdf`, new URL(req.url).searchParams.get('view') === '1');
}
