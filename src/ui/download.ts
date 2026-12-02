/** Save text as a file from an extension page or the content script. */
export function downloadText(text: string, title: string, ext: 'md' | 'srt' | 'json', mime: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  a.download = `${(title || 'bilibilidry').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60)}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
