import { NodeContentsList } from '../../default/components/NodeContentsList';
import { useMenu4NodeContentsModel } from '../hooks/use-menu4-node-contents-model';
import type { Menu4NodeContentsProps } from '../types/menu4.types';

export function Menu4NodeContentsScreen(props: Menu4NodeContentsProps) {
  const model = useMenu4NodeContentsModel(props);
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
