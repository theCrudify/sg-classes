import { Download, Printer } from 'lucide-react';
import { buttonClass } from './Button';

/**
 * The button saves the document as a PDF file; the printer icon beside it opens it in a new
 * tab in the browser's PDF viewer, to read or print there.
 */
export function PdfLink({
  href,
  label,
  printLabel,
  fileName,
}: {
  href: string;
  label: string;
  printLabel: string;
  /** Saved file name, e.g. invoice-INV-2026-00001.pdf; the URL also ends in .pdf. */
  fileName?: string;
}) {
  const url = `${href}.pdf`;
  return (
    <span className="inline-flex items-center">
      <a href={url} download={fileName ?? true} className={`${buttonClass('ghost', 'sm')} rounded-r-none`}>
        <Download />
        {label}
      </a>
      <a
        href={`${url}?view=1`}
        target="_blank"
        rel="noopener"
        aria-label={`${printLabel}: ${label}`}
        title={printLabel}
        className={`${buttonClass('ghost', 'sm')} -ml-px rounded-l-none px-2`}
      >
        <Printer />
      </a>
    </span>
  );
}
