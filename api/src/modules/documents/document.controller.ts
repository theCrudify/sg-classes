import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { DocumentService } from './document.service.js';
import type { DocumentDto } from './document.dto.js';

export class DocumentController extends BaseController {
  constructor(private readonly documents: DocumentService) {
    super();
  }

  download = async (req: Request, res: Response) => {
    const { params } = this.dto<DocumentDto>(req);
    const { filename, pdf } = await this.documents.render(this.user(req), params.kind, params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).end(pdf);
  };
}
