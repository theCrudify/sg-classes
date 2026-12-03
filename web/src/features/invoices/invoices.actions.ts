'use server';

import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { invoiceService } from './invoices.service';
import { ClaimSchema, MarkPaidSchema, ReasonSchema } from './invoices.schema';

const fields = (form: FormData) => Object.fromEntries(form.entries());
const adminPaths = ['/admin', '/admin/invoices', '/admin/students'];

export async function claimAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(ClaimSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await invoiceService()).claim(p.data.id, p.data.reference);
  }, ['/student/invoices']);
}

export async function markPaidAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(MarkPaidSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await invoiceService()).markPaid(p.data.id, p.data.method, p.data.reference);
  }, adminPaths);
}

export async function revertAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(ReasonSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await invoiceService()).revert(p.data.id, p.data.reason);
  }, adminPaths);
}

export async function voidAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(ReasonSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await invoiceService()).void(p.data.id, p.data.reason);
  }, adminPaths);
}
