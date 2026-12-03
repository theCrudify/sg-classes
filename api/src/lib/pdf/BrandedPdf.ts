import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

// fileURLToPath decodes the path (the repo may live in a folder with spaces).
const asset = (p: string) => fileURLToPath(new URL(`../../../assets/${p}`, import.meta.url));

// Theme tokens from the brief, for documents (the web keeps its own in globals.css).
const NAVY = '#2F3F5F';
const GOLD = '#F1C019';
const MUTED = '#6E7585';
const CLOUD = '#E0E2E7';

export interface PdfRow {
  label: string;
  value: string;
  bold?: boolean;
}

/**
 * A one-page A4 document in the Star Generation theme: logo, gold rule, DM Sans. Built in
 * memory and returned as a Buffer; nothing is stored (B5 improvements 3).
 */
export class BrandedPdf {
  private readonly doc: PDFKit.PDFDocument;
  private readonly chunks: Buffer[] = [];

  constructor(title: string) {
    this.doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: { Title: title, Author: 'PT. Generasi Bintang Cemerlang' },
    });
    this.doc.on('data', (c: Buffer) => this.chunks.push(c));
    this.doc.registerFont('DM', asset('fonts/DMSans-Regular.ttf'));
    this.doc.registerFont('DM-Bold', asset('fonts/DMSans-Bold.ttf'));
    this.doc.image(asset('brand/star-generation-logo.png'), 50, 36, { fit: [180, 56] });
    this.doc.rect(50, 100, 495, 3).fill(GOLD);
    this.doc.font('DM-Bold').fontSize(20).fillColor(NAVY).text(title, 50, 120);
    this.doc.moveDown(0.5);
  }

  line(text: string, opts: { muted?: boolean; size?: number } = {}): this {
    this.doc
      .font('DM')
      .fontSize(opts.size ?? 10)
      .fillColor(opts.muted ? MUTED : NAVY)
      .text(text);
    return this;
  }

  /** Label/value rows with right-aligned values (tabular figures for money). */
  rows(rows: PdfRow[]): this {
    this.doc.moveDown(0.5);
    for (const r of rows) {
      const y = this.doc.y;
      this.doc
        .font(r.bold ? 'DM-Bold' : 'DM')
        .fontSize(11)
        .fillColor(NAVY)
        .text(r.label, 50, y, { width: 300 });
      this.doc.font(r.bold ? 'DM-Bold' : 'DM').text(r.value, 350, y, { width: 195, align: 'right' });
      this.doc
        .moveTo(50, this.doc.y + 4)
        .lineTo(545, this.doc.y + 4)
        .lineWidth(0.5)
        .strokeColor(CLOUD)
        .stroke();
      this.doc.moveDown(0.6);
    }
    return this;
  }

  /** A table: header and rows of cells, the last column right-aligned. */
  table(header: string[], body: string[][], widths: number[]): this {
    this.doc.moveDown(0.8);
    const draw = (cells: string[], bold: boolean) => {
      const y = this.doc.y;
      let x = 50;
      cells.forEach((c, i) => {
        const last = i === cells.length - 1;
        this.doc
          .font(bold ? 'DM-Bold' : 'DM')
          .fontSize(9)
          .fillColor(bold ? MUTED : NAVY);
        this.doc.text(c, x, y, { width: widths[i]!, align: last ? 'right' : 'left' });
        x += widths[i]!;
      });
      this.doc.y = Math.max(this.doc.y, y + 14);
      this.doc.x = 50;
    };
    draw(header, true);
    for (const r of body) draw(r, false);
    return this;
  }

  note(text: string): this {
    this.doc.moveDown(1.5);
    const y = this.doc.y;
    this.doc.rect(50, y, 3, 30).fill(GOLD);
    this.doc
      .font('DM')
      .fontSize(9)
      .fillColor(MUTED)
      .text(text, 60, y + 2, { width: 480 });
    return this;
  }

  async toBuffer(): Promise<Buffer> {
    const done = new Promise<Buffer>((resolve) =>
      this.doc.on('end', () => resolve(Buffer.concat(this.chunks))),
    );
    this.doc
      .font('DM')
      .fontSize(8)
      .fillColor(MUTED)
      .text(
        'PT. Generasi Bintang Cemerlang · Ruko Northridge Business Center Blok A6 no. 17, BSD, Tangerang',
        50,
        780,
        { width: 495, align: 'center' },
      );
    this.doc.end();
    return done;
  }
}
