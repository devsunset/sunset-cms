import type { ContentBlockViewProps } from '../../manifest';
import {
  classNameForLayoutGap,
  classNameForLayoutRatio,
  layoutColumns,
  normalizeLayoutGap,
  normalizeLayoutRatio,
} from '../../publish/layout-grid-classes';

export function LayoutRowServerView({
  block,
  renderChild,
  sanitizeHtml: _sanitizeHtml,
}: ContentBlockViewProps) {
  const data: any = block.data ?? {};
  const ratio = normalizeLayoutRatio(data.ratio);
  const gap = normalizeLayoutGap(data.gap);
  const columns = layoutColumns<any>(data);
  const gapClass = classNameForLayoutGap(gap);

  return (
    <div
      className={`grid min-w-0 ${gapClass} ${classNameForLayoutRatio(ratio)}`}
    >
      {[columns.left, columns.right].map((column, columnIndex) => (
        <div key={columnIndex} className={`flex min-w-0 flex-col ${gapClass}`}>
          {column.map((child) => (
            <div key={child.id} className="min-w-0">
              {renderChild ? renderChild(child) : null}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
