/**
 * File downloads through RTK Query. The store must hold plain data, so a download's response
 * is turned into an object URL (a string) here, and saved and freed by `saveFile`.
 */

/** responseHandler for file endpoints: an object URL on success, the JSON error body otherwise. */
export async function toObjectUrl(r: Response) {
  if (!r.ok) return r.json().catch(() => ({ message: 'Download failed' }));
  return URL.createObjectURL(await r.blob());
}

/** Save a downloaded file from its object URL, then free it. */
export function saveFile(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
