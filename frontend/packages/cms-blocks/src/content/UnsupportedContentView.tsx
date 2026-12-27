import type { ContentBlockViewProps } from '../manifest';

export function UnsupportedContentView({ block }: ContentBlockViewProps) {
  return (
    <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
      지원되지 않는 블록: <code className="font-mono">{block.type}</code>
    </div>
  );
}

