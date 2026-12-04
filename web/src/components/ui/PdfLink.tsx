import { Download, Printer } from 'lucide-react';
import { buttonClass } from './Button';

/**
 * A document opens in a new tab in the browser's PDF viewer (view and print there); the
 * icon beside it saves the file instead.
 */
export function PdfLink({
  href,
  label,
  downloadLabel,
}: {
  href: string;
  label: string;
  downloadLabel: string;
}) {
  return (
    <span className="inline-flex items-center">
      <a
        href={href}
        target="_blank"
        rel="noopener"
        className={`${buttonClass('ghost', 'sm')} rounded-r-none`}
      >
        <Printer />
        {label}
      </a>
      <a
        href={`${href}?download=1`}
        aria-label={`${downloadLabel}: ${label}`}
        title={downloadLabel}
        className={`${buttonClass('ghost', 'sm')} -ml-px rounded-l-none px-2`}
      >
        <Download />
      </a>
    </span>
  );
}
