import { INVOICE_STATUS, type InvoiceStatus } from '../core/codes.generated.js';
import { ConflictError } from '../core/errors/AppError.js';

type Action = 'pay' | 'claim' | 'void' | 'revert';

// The only place that knows which invoice status allows which action (D5).
const TRANSITIONS: Record<Action, { from: InvoiceStatus; to: InvoiceStatus }> = {
  pay: { from: INVOICE_STATUS.unpaid, to: INVOICE_STATUS.paid },
  claim: { from: INVOICE_STATUS.unpaid, to: INVOICE_STATUS.unpaid },
  void: { from: INVOICE_STATUS.unpaid, to: INVOICE_STATUS.void },
  revert: { from: INVOICE_STATUS.paid, to: INVOICE_STATUS.unpaid },
};

export class InvoiceStateMachine {
  static next(current: string, action: Action): InvoiceStatus {
    const t = TRANSITIONS[action];
    if (current === t.from) return t.to;
    if (action === 'revert')
      throw new ConflictError('INVOICE_NOT_PAID', 'Only a paid invoice can be reverted.');
    throw new ConflictError('INVOICE_NOT_UNPAID', 'This invoice is no longer unpaid.');
  }
}
