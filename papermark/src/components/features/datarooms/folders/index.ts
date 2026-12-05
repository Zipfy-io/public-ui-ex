/**
 * @file src/components/features/datarooms/folders/index.ts
 * @description 1:1 fold of upstream `components/datarooms/folders/index.tsx`
 * (pin `ed19717`). The admin dataroom documents surfaces (PAGE-1002/1003,
 * ZIP-3875) re-add the `SidebarFolderTree` / `SidebarFolderTreeSelection`
 * exports alongside the viewer-side `ViewFolderTree`.
 */
import { SidebarFolderTreeSelection } from "./selection-tree";
import { SidebarFolderTree } from "./sidebar-tree";
import { ViewFolderTree } from "./view-tree";

export { SidebarFolderTree, SidebarFolderTreeSelection, ViewFolderTree };
