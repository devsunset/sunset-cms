import type { ContentBlockViewProps } from '../manifest';
import { blockRootAttrs } from '../publish/block-root';

export function UnsupportedContentView({
  block,
  rootProps,
}: ContentBlockViewProps) {
  return (
    <div
      {...blockRootAttrs(
        rootProps,
        'border-border bg-muted/40 text-muted-foreground rounded-lg border px-3 py-2 text-sm',
      )}
    >
      지원되지 않는 블록: <code className="font-mono">{block.type}</code>
    </div>
  );
}
