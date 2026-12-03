import { ROLE } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import type { IDocumentRepository } from './document.repository.js';
import { renderCreditNote, renderInvoice, renderReceipt } from './document.renderer.js';

export type DocumentKind = 'invoice' | 'receipt' | 'credit-note';

/** D10: students download their own invoices, receipts and credit notes; admins any (scenario 48). */
export class DocumentService {
  constructor(private readonly uow: IUnitOfWork<{ documents: IDocumentRepository }>) {}

  async render(user: AuthUser, kind: DocumentKind, id: string): Promise<{ filename: string; pdf: Buffer }> {
    const studentId = user.role === ROLE.admin ? undefined : user.id;
    if (kind === 'credit-note') {
      const c = await this.uow.read(({ documents }) => documents.creditNote(id, studentId));
      if (!c) throw new NotFoundError('Document not found.');
      return { filename: `${c.number}.pdf`, pdf: await renderCreditNote(c) };
    }
    const i = await this.uow.read(({ documents }) => documents.invoice(id, studentId));
    // A receipt exists only for a paid invoice.
    if (!i || (kind === 'receipt' && !i.is_paid)) throw new NotFoundError('Document not found.');
    return {
      filename: `${kind === 'receipt' ? 'receipt' : 'invoice'}-${i.number}.pdf`,
      pdf: kind === 'receipt' ? await renderReceipt(i) : await renderInvoice(i),
    };
  }
}
