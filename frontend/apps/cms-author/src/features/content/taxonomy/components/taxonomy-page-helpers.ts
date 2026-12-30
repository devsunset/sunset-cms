'use client';

import { type ChangeEvent } from 'react';

import { fetchTaxonomyContents, fetchTaxonomySearch, type TaxonomyContentResponse } from '../services/content-taxonomies';
import type { TaxonomyGroup, TaxonomyTreeNode } from '../types';


export type SelectedNode = TaxonomyTreeNode & { description?: string | null };

export function pickDefaultGroupId(selectedGroupId: number | null, groups: TaxonomyGroup[]): number | null {
  if (selectedGroupId != null) return null;
  const firstId = groups[0]?.id;
  return firstId ?? null;
}

export function emptyContentsResult(page: number, size: number) {
  return { total: 0, page, size, items: [] as TaxonomyContentResponse[] };
}

export function normalizeTaxonomyGroupCodeInput(s: string) {
  return s.toUpperCase().replaceAll(/[^A-Z0-9_]/g, '');
}

export function isValidTaxonomyGroupCode(s: string) {
  return /^[A-Z0-9_]{1,64}$/.test(s);
}

export function collectLoadedTaxonomyNodeMap(params: {
  selected: SelectedNode;
  rootNodes: TaxonomyTreeNode[];
  selectedGroupId: number | null;
  expandedIds: Set<number>;
  getChildren: (parentId: number) => TaxonomyTreeNode[] | undefined;
}) {
  const { selected, rootNodes, selectedGroupId, expandedIds, getChildren } = params;
  const nodeMap = new Map<number, TaxonomyTreeNode | SelectedNode>();
  for (const root of rootNodes) {
    nodeMap.set(root.id, root);
  }
  if (selectedGroupId == null) {
    nodeMap.set(selected.id, selected);
    return nodeMap;
  }
  for (const expandedId of expandedIds) {
    const childNodes = getChildren(expandedId);
    if (childNodes == null) continue;
    for (const child of childNodes) {
      nodeMap.set(child.id, child);
    }
  }
  nodeMap.set(selected.id, selected);
  return nodeMap;
}

export function buildTaxonomyNamePath(selected: SelectedNode, nodeMap: Map<number, TaxonomyTreeNode | SelectedNode>) {
  const visited = new Set<number>();
  const names: string[] = [];
  let cursor: (TaxonomyTreeNode | SelectedNode) | undefined = selected;
  while (cursor != null) {
    names.unshift(cursor.name);
    if (cursor.parentId == null) break;
    if (visited.has(cursor.id)) break;
    visited.add(cursor.id);
    cursor = nodeMap.get(cursor.parentId);
  }
  return names.join(' > ');
}

export function buildSelectedNodePathText(params: {
  selected: SelectedNode | null;
  rootNodes: TaxonomyTreeNode[];
  selectedGroupId: number | null;
  expandedIds: Set<number>;
  getChildren: (parentId: number) => TaxonomyTreeNode[] | undefined;
}) {
  const { selected, rootNodes, selectedGroupId, expandedIds, getChildren } = params;
  if (selected == null) return null;
  const nodeMap = collectLoadedTaxonomyNodeMap({
    selected,
    rootNodes,
    selectedGroupId,
    expandedIds,
    getChildren,
  });
  return buildTaxonomyNamePath(selected, nodeMap);
}

export function applyNormalizedInputWhenNotComposing(
  e: ChangeEvent<HTMLInputElement>,
  normalizer: (s: string) => string,
  setValue: (v: string) => void,
) {
  setValue(normalizer(e.target.value));
}

export function groupLabel(g: TaxonomyGroup) {
  return `${g.name} (${g.code})`;
}

export function safeNumber(v: string, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function parseIdsCsv(csv: string | null | undefined): number[] {
  if (!csv) return [];
  return csv
    .split(',')
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
}

export async function safeFetchTaxonomySearch(p: {
  selectedGroupId: number | null;
  searchText: string;
  includeDisabled: boolean;
}) {
  if (p.selectedGroupId == null) return [];
  return fetchTaxonomySearch({
    groupId: p.selectedGroupId,
    q: p.searchText.trim(),
    includeDisabled: p.includeDisabled,
  });
}

export async function safeFetchTaxonomyContents(p: {
  selectedGroupId: number | null;
  selected: SelectedNode | null;
  contentsPage: number;
  contentsSize: number;
  includeDescendants: boolean;
}) {
  if (p.selectedGroupId == null || p.selected == null) return emptyContentsResult(p.contentsPage, p.contentsSize);
  return fetchTaxonomyContents({
    groupId: p.selectedGroupId,
    taxonomyId: p.selected.id,
    includeDescendants: p.includeDescendants,
    page: p.contentsPage,
    size: p.contentsSize,
  });
}
