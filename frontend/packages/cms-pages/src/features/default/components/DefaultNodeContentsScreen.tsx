import { parseBindingParams } from '../../../lib/binding-params';
import { useDefaultNodeContentsModel } from '../hooks/use-default-node-contents-model';
import type { DefaultNodeContentsProps } from '../types/default-types';
import { NodeContentsList } from './NodeContentsList';

export function DefaultNodeContentsScreen(props: DefaultNodeContentsProps) {
  const model = useDefaultNodeContentsModel(props);
  const params = parseBindingParams(props.bindingParams);
  return (
    <NodeContentsList
      path={props.path}
      title={params.title || model.title}
      total={model.total}
      listError={model.listError}
      contents={model.contents}
      description={params.description || undefined}
      eyebrow={params.eyebrow || undefined}
      listStyle={params.listStyle ?? props.listStyle}
      page={props.page}
      pageSize={props.pageSize}
      showSearch={params.showSearch}
      locale={props.locale}
    />
  );
}
