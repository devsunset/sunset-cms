import { NodeContentsList } from '../../default/components/NodeContentsList';
import { useMenu5NodeContentsModel } from '../hooks/use-menu5-node-contents-model';
import type { Menu5NodeContentsProps } from '../types/menu5.types';

export function Menu5NodeContentsScreen(props: Menu5NodeContentsProps) {
  const model = useMenu5NodeContentsModel(props);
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
