import { FileText } from 'lucide-react';
import { buttonClass } from './Button';

/**
 * Opens the generated PDF document directly in the browser's built-in PDF viewer page (`inline`),
 * with the `.pdf` filename in both the URL path and `Content-Disposition` header.
 */
export function PdfLink({
  href,
  label,
  printLabel,
  fileName,
}: {
  href: string;
  label: string;
  printLabel?: string;
  /** Document file name, e.g. invoice-INV-2026-00001.pdf, appended as the final URL segment. */
  fileName?: string;
}) {
  void printLabel;
  const rawBase = href.replace(/\.pdf$/i, '');
  const cleanName = fileName
    ? fileName.toLowerCase().endsWith('.pdf')
      ? fileName
      : `${fileName}.pdf`
    : undefined;
  const url = cleanName ? `${rawBase}/${encodeURIComponent(cleanName)}` : `${rawBase}.pdf`;

  return (
    <a href={url} target="_blank" rel="noopener" className={buttonClass('ghost', 'sm')}>
      <FileText />
      {label}
    </a>
  );
}
