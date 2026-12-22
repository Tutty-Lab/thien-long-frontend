import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';

export function EmptyList({loading, children}: {loading?: boolean; children: string}) {
  return (
    <Empty role="status" className="gap-2 p-5 md:p-7">
      {loading && <Spinner/>}
      <EmptyDescription>{loading ? 'Đang tải…' : children}</EmptyDescription>
    </Empty>
  );
}
