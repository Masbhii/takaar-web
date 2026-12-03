function sanitizeFilename(raw: string): string | null {
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  const base = trimmed.split(/[/\\]/).pop()?.trim() ?? '';
  return base.length > 0 ? base : null;
}

export function extractFilenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;

  // RFC 5987 extended format: filename*=UTF-8''encoded-name.csv
  const extendedMatch = /filename\*\s*=\s*(?:UTF-8''|utf-8'')?([^;\r\n]+)/i.exec(header);
  if (extendedMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(extendedMatch[1].trim().replace(/^["']|["']$/g, ''));
      const sanitized = sanitizeFilename(decoded);
      if (sanitized) return sanitized;
    } catch {
      // Fall through to standard filename parameter
    }
  }

  // Standard format: filename="name.csv" or filename=name.csv
  const standardMatch = /filename\s*=\s*(?:"([^"\r\n]+)"|([^;\r\n]+))/i.exec(header);
  const candidate = standardMatch?.[1] ?? standardMatch?.[2];
  return candidate ? sanitizeFilename(candidate) : null;
}

export function resolveDownloadFilename(
  headers: Headers | undefined,
  fallbackFilename: string,
): string {
  const extracted = extractFilenameFromContentDisposition(
    headers?.get('Content-Disposition') ?? null,
  );
  return extracted ?? fallbackFilename;
}

export function triggerBlobDownload(
  blob: Blob,
  fallbackFilename: string,
  headers?: Headers,
): string {
  const filename = resolveDownloadFilename(headers, fallbackFilename);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return filename;
}
