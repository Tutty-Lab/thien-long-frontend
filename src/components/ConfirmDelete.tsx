import type { ReactElement } from 'react';
import { Trash2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel
} from '@/components/ui/alert-dialog';

type Props = {
  title: string;
  description?: string;
  onConfirm: () => void;
  children: ReactElement;
};

export function ConfirmDelete({title, description, onConfirm, children}: Props) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm bg-card sm:max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words text-base">{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description ?? 'Bạn không thể hoàn tác sau khi xóa.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}><Trash2/>Xóa</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
