import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** The admin's editor dialog. Children bring their own `.ad-editor-body` and `footer`. */
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="ad-editor p-0 gap-0 overflow-hidden" aria-describedby={undefined}>
        <DialogHeader className="ad-editor-header"><DialogTitle>{title}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
