import { NodeContentsList } from '../../default/components/NodeContentsList';
import { useMenu2NodeContentsModel } from '../hooks/use-menu2-node-contents-model';
import type { Menu2NodeContentsProps } from '../types/menu2.types';

export function Menu2NodeContentsScreen(props: Menu2NodeContentsProps) {
  const model = useMenu2NodeContentsModel(props);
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
