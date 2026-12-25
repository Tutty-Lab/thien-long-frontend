import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

/** A dialog that slides up from the bottom edge on phones, within reach of the thumb. */
export function Sheet({ title, description, className = '', close, children }: {
  title: string;
  description?: string;
  className?: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className={'ow-sheet ' + className} {...(description ? {} : { 'aria-describedby': undefined })}
        // Focusing the first field would open the keyboard over the sheet.
        onOpenAutoFocus={(e) => { if (matchMedia('(pointer:coarse)').matches) e.preventDefault(); }}>
        <header>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </header>
        <div className="ow-sheet-body">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
