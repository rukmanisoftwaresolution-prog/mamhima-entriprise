export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Prints a PDF blob through a hidden iframe; falls back to a new tab when the browser blocks it. */
export function printPdfBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.title = 'Print frame';

  const cleanup = (): void => {
    iframe.remove();
    URL.revokeObjectURL(url);
  };

  iframe.onload = () => {
    try {
      const frameWindow = iframe.contentWindow;
      if (!frameWindow) throw new Error('No frame window');
      frameWindow.focus();
      frameWindow.print();
      window.setTimeout(cleanup, 60_000);
    } catch {
      window.open(url, '_blank', 'noopener');
      window.setTimeout(cleanup, 60_000);
    }
  };
  iframe.src = url;
  document.body.appendChild(iframe);
}

export function pdfBlob(data: Blob): Blob {
  return new Blob([data], { type: 'application/pdf' });
}
