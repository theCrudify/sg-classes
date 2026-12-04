import { Download, Printer } from 'lucide-react';
import { buttonClass } from './Button';

/**
 * The button saves the document as a PDF file; the printer icon beside it opens it in a new
 * tab in the browser's PDF viewer, to read or print there.
 */
export function PdfLink({ href, label, printLabel }: { href: string; label: string; printLabel: string }) {
  return (
    <span className="inline-flex items-center">
      <a href={`${href}?download=1`} download className={`${buttonClass('ghost', 'sm')} rounded-r-none`}>
        <Download />
        {label}
      </a>
      <a
        href={href}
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
