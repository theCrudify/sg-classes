import { isDocumentKind, proxyPdf } from '@/lib/api/download';

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!isDocumentKind(kind) || !/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  return proxyPdf(`/documents/${kind}/${id}.pdf`);
}
