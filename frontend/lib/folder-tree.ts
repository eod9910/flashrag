import { FolderTreeNode } from "./library-api"

/**
 * Every subject in the tree, depth-first, each carrying how deeply it is
 * nested and the names of the subjects it sits inside.
 */
export interface FlatFolder {
  folder: FolderTreeNode
  depth: number
  /** Ancestor names, outermost first: ["Languages"] for Spanish. */
  ancestors: string[]
}

export function flattenTree(
  nodes: FolderTreeNode[],
  depth = 0,
  ancestors: string[] = []
): FlatFolder[] {
  return nodes.flatMap(folder => [
    { folder, depth, ancestors },
    ...flattenTree(folder.children || [], depth + 1, [...ancestors, folder.name]),
  ])
}

/** The IDs of everything nested under a subject, excluding the subject itself. */
export function collectDescendantIds(folder: FolderTreeNode): Set<string> {
  const ids = new Set<string>()
  const walk = (nodes: FolderTreeNode[]) => {
    for (const node of nodes) {
      ids.add(node.id)
      walk(node.children || [])
    }
  }
  walk(folder.children || [])
  return ids
}

export function findFolder(nodes: FolderTreeNode[], id: string): FolderTreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = findFolder(node.children || [], id)
    if (found) return found
  }
  return null
}

/**
 * Whether a subject can be dropped onto a target. A subject cannot go inside
 * itself, inside something it already contains, or back where it already is.
 */
export function canDrop(dragged: FolderTreeNode, target: FolderTreeNode): boolean {
  if (dragged.id === target.id) return false
  if (target.parentId === dragged.id) return false
  if (collectDescendantIds(dragged).has(target.id)) return false
  return dragged.parentId !== target.id
}

/**
 * How many resources to show on a subject's card. Parents account for their
 * children, so a subject holding only sub-subjects does not read as empty.
 */
export function resourceCount(folder: FolderTreeNode): number {
  return folder.totalDocumentCount ?? folder.documentCount ?? 0
}

export function countSubjects(nodes: FolderTreeNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countSubjects(node.children || []), 0)
}
