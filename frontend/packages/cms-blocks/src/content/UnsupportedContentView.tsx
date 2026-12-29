import type { ContentBlockViewProps } from '../manifest';

export function UnsupportedContentView({ block }: ContentBlockViewProps) {
  return (
    <div className="border-border bg-muted/40 text-muted-foreground rounded-lg border px-3 py-2 text-sm">
      지원되지 않는 블록: <code className="font-mono">{block.type}</code>
    </div>
  );
}
