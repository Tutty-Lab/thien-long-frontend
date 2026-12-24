import { Component, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Keeps a page that breaks from turning the whole phone blank. The usual cause is a page left open while a
 * newer version went online: the files it still wants to load are gone, and a reload fetches the new ones.
 */
export class Mishap extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="ad-mishap" role="alert">
        <b>Trang này chưa mở được</b>
        <p>Có thể vừa có bản mới. Tải lại trang là dùng tiếp được.</p>
        <Button onClick={() => location.reload()}><RotateCw/>Tải lại</Button>
      </div>
    );
  }
}
