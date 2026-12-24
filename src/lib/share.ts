import { toast } from 'sonner';
import { formError } from './feedback';

export async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    formError('Chưa sao chép được. Hãy bấm giữ vào chữ để chép.');
  }
}

export const canSend = 'share' in navigator;
/** The phone's own "share with…" list; copies the link where that fails. */
export async function sendLink(data: { title: string; text?: string; url: string }, copied: string) {
  try {
    await navigator.share(data);
  } catch (e) {
    if ((e as Error).name !== 'AbortError') await copyText(data.url, copied);
  }
}

/** A picture goes to the phone's share list (which can save it to the photos), elsewhere to the downloads. */
export async function givePicture(picture: Blob, name: string) {
  const file = new File([picture], name, { type: picture.type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}
