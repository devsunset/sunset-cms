import { NodeContentsList } from '../../default/components/NodeContentsList';
import { useMenu3NodeContentsModel } from '../hooks/use-menu3-node-contents-model';
import type { Menu3NodeContentsProps } from '../types/menu3.types';

export function Menu3NodeContentsScreen(props: Menu3NodeContentsProps) {
  const model = useMenu3NodeContentsModel(props);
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
