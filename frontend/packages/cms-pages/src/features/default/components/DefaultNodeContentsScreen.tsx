import { useDefaultNodeContentsModel } from '../hooks/use-default-node-contents-model';
import type { DefaultNodeContentsProps } from '../types/default.types';
import { NodeContentsList } from './NodeContentsList';

export function DefaultNodeContentsScreen(props: DefaultNodeContentsProps) {
  const model = useDefaultNodeContentsModel(props);
  return (
    <NodeContentsList
      path={props.path}
      title={model.title}
      total={model.total}
      listError={model.listError}
      contents={model.contents}
    />
  );
}
