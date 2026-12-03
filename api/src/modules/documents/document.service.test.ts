import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { STUDENT } from '../../../tests/fakes/settings.js';
import type { IDocumentRepository, InvoiceDocRow } from './document.repository.js';
import { DocumentService } from './document.service.js';

const invoice = {
  id: 'i1',
  number: 'INV-2026-00001',
  student_id: 'citra',
  student_name: 'Citra',
  student_email: 'c',
  class_name: 'Math',
  kind: 'initial',
  hours: 12,
  rate_snapshot: 150000n,
  amount: 1800000n,
  credit_applied: 450000n,
  status: 'unpaid',
  is_paid: false,
  issued_at: new Date(),
  due_at: new Date(),
  paid_at: null,
  payment_method: null,
  payment_ref: null,
} satisfies InvoiceDocRow;

describe('DocumentService', () => {
  it('renders the student’s own invoice and refuses a receipt for an unpaid one', async () => {
    const documents = {
      invoice: async (_id: string, studentId?: string) => (studentId === 'citra' ? invoice : null),
    } as unknown as IDocumentRepository;
    const service = new DocumentService(new FakeUnitOfWork({ documents }));
    const doc = await service.render(STUDENT, 'invoice', 'i1');
    expect(doc.pdf.subarray(0, 5).toString()).toBe('%PDF-');
    await expect(service.render(STUDENT, 'receipt', 'i1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(service.render({ ...STUDENT, id: 'dimas' }, 'invoice', 'i1')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
