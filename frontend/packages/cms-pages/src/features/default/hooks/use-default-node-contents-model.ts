import type { DefaultNodeContentsProps } from '../types/default-types';

export function useDefaultNodeContentsModel(props: DefaultNodeContentsProps) {
  return {
    title: props.localizedNodeName?.trim() || props.nodeName || props.path,
    total: props.total,
    listError: props.listError,
    contents: props.contents,
    hasContents: props.contents.length > 0,
  };
}
