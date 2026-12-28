import { NodeContentsList } from '../../default/components/NodeContentsList';
import { useMenu1NodeContentsModel } from '../hooks/use-menu1-node-contents-model';
import type { Menu1NodeContentsProps } from '../types/menu1.types';

export function Menu1NodeContentsScreen(props: Menu1NodeContentsProps) {
  const model = useMenu1NodeContentsModel(props);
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
