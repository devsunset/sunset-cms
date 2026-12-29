import type { ContentBlockViewProps } from '../../manifest';
import {
  classNameForLayoutGap,
  classNameForLayoutRatio,
  layoutChildren,
  normalizeLayoutGap,
  normalizeLayoutRatio,
} from '../../publish/layout-grid-classes';

export function LayoutRowServerView({ block, renderChild, sanitizeHtml: _sanitizeHtml }: ContentBlockViewProps) {
  const data: any = block.data ?? {};
  const ratio = normalizeLayoutRatio(data.ratio);
  const gap = normalizeLayoutGap(data.gap);
  const children: any[] = layoutChildren<any>(data);

  return (
    <div className={`grid min-w-0 ${classNameForLayoutGap(gap)} ${classNameForLayoutRatio(ratio)}`}>
      {children.map((child) => (
        <div key={child.id} className="min-w-0">
          {renderChild ? renderChild(child) : null}
        </div>
      ))}
    </div>
  );
}
