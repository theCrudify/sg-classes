import { proxyPdf } from '@/lib/api/download';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  return proxyPdf(`/payouts/${id}/slip.pdf`, new URL(req.url).searchParams.get('download') === '1');
}
