import { localizedHref, type SiteLocale,stripLocalePrefix } from './locale';

import { stripPublicPathSuffix, withPublicPathSuffix } from '@sunset/cms-pages';

/** GET /api/content/contents/modules/tree 노드(평면 목록). */
export type SiteTreeNode = Readonly<{
  id: number;
  parentId: number | null;
  name: string;
  /** 언어별 메뉴 이름 {"en": "About"}. 없으면 name을 쓴다. */
  nameI18n?: Record<string, unknown> | null;
  path: string;
  nodeRole: string | null;
  bindingType: string | null;
  bindingRef: string | null;
  sortOrder: number | null;
}>;

export type SiteMenuNode = Readonly<{
  id: string;
  name: string;
  href: string;
  /** 정규화 경로(선행 / 없음). 루트는 빈 문자열. */
  path: string;
  external: boolean;
  children: readonly SiteMenuNode[];
}>;

export function normalizeNodePath(path: string): string {
  return path.trim().replace(/^\/+|\/+$/g, '');
}

function nodeHref(
  node: SiteTreeNode,
  locale: SiteLocale,
): { href: string; external: boolean } {
  if (node.bindingType === 'EXTERNAL_URL' && node.bindingRef?.trim()) {
    return { href: node.bindingRef.trim(), external: true };
  }
  const path = normalizeNodePath(node.path);
  return {
    href: localizedHref(path ? withPublicPathSuffix(`/${path}`) : '/', locale),
    external: false,
  };
}

/**
 * 평면 노드 목록을 메뉴 트리로 조립한다.
 * 루트(parentId 없음)의 자식이 1단계 메뉴이며, FOLDER 노드도 메뉴로 쓴다
 * (대형 사이트의 섹션 폴더). 이름·경로가 빈 노드는 제외한다.
 */
function localizedName(node: SiteTreeNode, locale: string): string {
  const localized =
    node.nameI18n && Object.hasOwn(node.nameI18n, locale)
      ? Reflect.get(node.nameI18n, locale)
      : undefined;
  return typeof localized === 'string' && localized.trim().length > 0
    ? localized.trim()
    : node.name.trim();
}

export function buildSiteMenuTree(
  nodes: readonly SiteTreeNode[],
  locale: SiteLocale = 'ko',
): SiteMenuNode[] {
  const usable = nodes.filter((node) => node.name.trim().length > 0);
  const root = usable.find((node) => node.parentId == null);
  const byParent = new Map<number, SiteTreeNode[]>();
  for (const node of usable) {
    if (node.parentId == null) continue;
    const list = byParent.get(node.parentId) ?? [];
    list.push(node);
    byParent.set(node.parentId, list);
  }
  const sortNodes = (list: SiteTreeNode[]): SiteTreeNode[] =>
    [...list].sort(
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id,
    );
  const build = (node: SiteTreeNode, depth: number): SiteMenuNode => {
    const { href, external } = nodeHref(node, locale);
    return {
      id: String(node.id),
      name: localizedName(node, locale),
      href,
      path: normalizeNodePath(node.path),
      external,
      // 전체 깊이를 유지한다(메가/LNB/사이트맵/푸터가 같은 트리를 쓴다).
      // 순환 데이터 방어용 상한만 둔다.
      children:
        depth >= 10
          ? []
          : sortNodes(byParent.get(node.id) ?? []).map((child) =>
              build(child, depth + 1),
            ),
    };
  };
  const topLevel = root
    ? sortNodes(byParent.get(root.id) ?? [])
    : sortNodes(
        usable.filter((node) => !normalizeNodePath(node.path).includes('/')),
      );
  return topLevel
    .filter((node) => normalizeNodePath(node.path).length > 0)
    .map((node) => build(node, 1));
}

/** 현재 경로가 속한 1단계 메뉴와 그 하위 메뉴(LNB용). */
export function findCurrentSection(
  tree: readonly SiteMenuNode[],
  pathname: string,
): SiteMenuNode | null {
  const current = normalizeNodePath(
    stripPublicPathSuffix(stripLocalePrefix(pathname)),
  );
  if (!current) return null;
  return (
    tree.find(
      (node) =>
        !node.external &&
        (current === node.path || current.startsWith(`${node.path}/`)),
    ) ?? null
  );
}

/** 현재 경로까지의 메뉴 trail(브레드크럼·사이트맵 현재 위치용). */
export function findMenuTrail(
  tree: readonly SiteMenuNode[],
  pathname: string,
): SiteMenuNode[] {
  const current = normalizeNodePath(
    stripPublicPathSuffix(stripLocalePrefix(pathname)),
  );
  if (!current) return [];
  const trail: SiteMenuNode[] = [];
  let level: readonly SiteMenuNode[] = tree;
  for (;;) {
    const found = level.find(
      (node) =>
        !node.external &&
        (current === node.path || current.startsWith(`${node.path}/`)),
    );
    if (!found) break;
    trail.push(found);
    if (current === found.path) break;
    level = found.children;
  }
  return trail;
}
