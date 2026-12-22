import { useState } from 'react';
import { EditorContent, useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { Markdown } from '@tiptap/markdown';
import { DOMParser as SchemaParser } from '@tiptap/pm/model';
import { Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Undo2, Redo2, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import './article-body.css';

type Props = {
  value: string;
  label: string;
  onChange: (markdown: string) => void;
  title?: string;
  onTitle?: (title: string) => void;
};

function headingText(node: JSONContent): string {
  return node.text ?? (node.content ?? []).map(headingText).join('');
}

export default function ArticleBody({ value, label, onChange, title, onTitle }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ underline: false, strike: false, link: { openOnClick: false, autolink: false } }),
      Image.configure({ inline: true }),
      Markdown.configure({ markedOptions: { breaks: true } }),
    ],
    content: value,
    contentType: 'markdown',
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getMarkdown()),
    editorProps: {
      attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, class: 'article-copy' },
      transformPastedHTML: () => '', // The handler below reads the original clipboard in an inert template.
      handlePaste(view, event) {
        const clipboard = event.clipboardData;
        if (!editor || !clipboard) return false;
        const text = clipboard.getData('text/plain').replace(/\r\n?/g, '\n');
        const html = clipboard.getData('text/html');
        if (!html && !text) return true;
        if (text.length > 40000 || html.length > 2000000) {
          toast.error('Nội dung quá dài. Hãy dán từng phần nhỏ hơn.');
          return true;
        }
        // Parse clipboard markup into the editor schema. Never mount the source HTML.
        const template = document.createElement('template');
        template.innerHTML = html;
        const fragment = template.content;
        fragment.querySelectorAll('script,style,iframe,object,svg,button,form,img').forEach((el) => el.remove());
        const rich = fragment.querySelector(
          'h1,h2,h3,h4,h5,h6,ul,ol,blockquote,strong,em,b,i,a[href],[style*="font-weight"],[style*="font-style"]',
        );
        const raw = text.replace(/^\s*`{3}(?:markdown|md)?\s*\n([\s\S]*?)\n`{3}\s*$/i, '$1');
        const markdown = /^(?:#{1,6} |>[ \t])|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)/m.test(raw);
        const doc =
          html && (!text || (rich && !markdown && !fragment.querySelector('pre code')))
            ? SchemaParser.fromSchema(view.state.schema).parse(fragment).toJSON()
            : editor.markdown!.parse(raw.replaceAll('<', '&lt;'));
        const blocks: JSONContent[] = doc.content ?? [];
        const first = blocks[0];
        if (onTitle && editor.isEmpty && first?.type === 'heading' && first.attrs?.level === 1) {
          const heading = headingText(first).trim();
          if (heading && (!title?.trim() || title.trim() === heading)) {
            if (!title?.trim()) onTitle(heading);
            blocks.shift();
          }
        }
        const content = blocks.length === 1 && blocks[0].type === 'paragraph' ? blocks[0].content : blocks;
        if (content?.length) editor.commands.insertContent(content);
        return true;
      },
    },
  });
  if (!editor) return null;
  const tools = [
    {
      name: 'Tiêu đề phụ',
      icon: Heading2,
      active: editor.isActive('heading', { level: 2 }),
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      name: 'Tiêu đề nhỏ',
      icon: Heading3,
      active: editor.isActive('heading', { level: 3 }),
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      name: 'In đậm',
      icon: Bold,
      active: editor.isActive('bold'),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      name: 'In nghiêng',
      icon: Italic,
      active: editor.isActive('italic'),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      name: 'Danh sách',
      icon: List,
      active: editor.isActive('bulletList'),
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      name: 'Đánh số',
      icon: ListOrdered,
      active: editor.isActive('orderedList'),
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      name: 'Trích dẫn',
      icon: Quote,
      active: editor.isActive('blockquote'),
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      name: 'Liên kết',
      icon: Link2,
      active: editor.isActive('link') || link !== null,
      run: () => setLink(link === null ? editor.getAttributes('link').href || '' : null),
    },
    {
      name: 'Hoàn tác',
      icon: Undo2,
      disabled: !editor.can().undo(),
      run: () => editor.chain().focus().undo().run(),
    },
    {
      name: 'Làm lại',
      icon: Redo2,
      disabled: !editor.can().redo(),
      run: () => editor.chain().focus().redo().run(),
    },
  ];
  function applyLink() {
    if (!editor) return;
    const href = link?.trim() || '';
    if (href && (!/^(https?:\/\/[^/]|\/(?!\/)|mailto:|tel:|#)/i.test(href) || /[\s\\]/.test(href))) {
      toast.error('Dùng liên kết https:// hoặc đường dẫn bắt đầu bằng /.');
      return;
    }
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!href) chain.unsetLink().run();
    else if (editor.state.selection.empty && !editor.isActive('link'))
      chain.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
    setLink(null);
  }
  return (
    <div className="article-editor">
      <div className="article-tools" role="group" aria-label="Định dạng nội dung">
        {tools.map(({ name, icon: Icon, active, run, disabled }) => (
          <Button
            key={name}
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={disabled}
            aria-label={name}
            title={name}
            aria-pressed={active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={run}
          >
            <Icon />
          </Button>
        ))}
      </div>
      {link !== null && (
        <div className="tools article-link">
          <Input
            autoFocus
            aria-label="Địa chỉ liên kết"
            placeholder="https://"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyLink();
              if (e.key === 'Escape') setLink(null);
            }}
          />
          <Button type="button" size="sm" onClick={applyLink}>
            {link.trim() ? 'Áp dụng' : 'Bỏ liên kết'}
          </Button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
