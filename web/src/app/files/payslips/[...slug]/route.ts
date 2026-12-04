import { proxyPdf } from '@/lib/api/download';

export async function GET(req: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const raw = slug[0] ?? '';
  const id = raw.replace(/\.pdf$/i, '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  return proxyPdf(`/payouts/${id}/slip.pdf`, new URL(req.url).searchParams.get('download') === '1');
}
