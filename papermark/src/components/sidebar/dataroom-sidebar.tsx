"use client";

/**
 * Port of upstream `components/sidebar/dataroom-sidebar.tsx` (pin
 * `ed19717`) — the dataroom-scoped sidebar body: scrolling brand header
 * with the frozen snowflake, the nav list (documents / permissions /
 * participants / analytics / Q&A / request list / branding / settings), the
 * share button and the archive shortcut. Folds: the dataroom id derives
 * from the real pathname, `internalName` reads the dataroomSettings slice,
 * `isFrozen` folds to the `frozenAt` stamp, the detail routes carry the
 * `?tab=` fold and the settings sub-entries the `?section=` fold (PAGE-1001
 * norms), the request-list gate reads the dataroomSettings slice (the ee
 * feature-flag probe severs), and the analytics capture routes through the
 * mock event sink where used.
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { useEffect, useRef, useState } from "react";

import {
  BarChart3Icon,
  BellIcon,
  BookOpenIcon,
  BrushIcon,
  ChevronLeftIcon,
  ChevronRight,
  CogIcon,
  DownloadIcon,
  FolderIcon,
  LinkIcon,
  ListChecksIcon,
  LogsIcon,
  MessagesSquareIcon,
  SendIcon,
  ShieldCheckIcon,
  ShieldIcon,
  SnowflakeIcon,
  TableIcon,
  TriangleAlertIcon,
  UserRoundIcon,
  UsersIcon,
} from "lucide-react";

import { useSelfMembership } from "@/lib/hooks/use-self-membership";
import { cn } from "@/lib/utils";
import { DataroomLinkSheet } from "@/components/features/dataroom-link-sheet";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

function ScrollingText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const text = textRef.current;
    if (!container || !text) return;

    const check = () => {
      const diff = text.scrollWidth - container.clientWidth;
      setOverflow(diff > 0 ? diff : 0);
    };
    check();

    const observer = new ResizeObserver(check);
    observer.observe(container);
    return () => observer.disconnect();
  }, [children]);

  const animate = overflow > 0 && hovered;

  return (
    <div
      ref={containerRef}
      className={cn("overflow-hidden", className)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span
        ref={textRef}
        className={cn(
          "inline-block whitespace-nowrap transition-transform duration-300 ease-in-out",
          !animate && "!translate-x-0",
        )}
        style={
          animate
            ? ({
                "--marquee-offset": `-${overflow}px`,
                transform: `translateX(var(--marquee-offset))`,
                transitionDuration: `${Math.max(overflow * 8, 600)}ms`,
              } as React.CSSProperties)
            : undefined
        }
      >
        {children}
      </span>
    </div>
  );
}

interface DataroomNavSubItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DataroomNavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  segment: string;
  segments?: string[];
  items?: DataroomNavSubItem[];
}

export function DataroomSidebarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dataroomId = pathname.startsWith("/datarooms/")
    ? (pathname.split("/").filter(Boolean)[1] ?? "")
    : "";
  const { dataroom } = useDataroom(dataroomId);
  const { state, isMobile } = useSidebar();
  const { isDataroomMember } = useSelfMembership();
  const settingsState = useDataroomsStore(
    (storeState) => storeState.dataroomSettings[dataroomId],
  );
  // The dataroom-settings request-list gate lives in the copy-on-boot
  // settings slice (the `requestListEnabled` column fold — PAGE-1001 norm);
  // the ee feature-flag probe severs alongside it.
  const isRequestListFeatureEnabled = settingsState?.requestListEnabled ?? false;
  const tab = searchParams.get("tab") ?? "";
  const section = searchParams.get("section") ?? "";
  const [isLinkSheetOpen, setIsLinkSheetOpen] = useState(false);

  // Dataroom-scoped members manage the room but cannot delete/freeze it.
  const settingsItems: DataroomNavSubItem[] = [
    {
      title: "General",
      href: `/datarooms/${dataroomId}/settings`,
      icon: CogIcon,
    },
    {
      title: "Introduction",
      href: `/datarooms/${dataroomId}/settings?section=introduction`,
      icon: BookOpenIcon,
    },
    {
      title: "Notifications",
      href: `/datarooms/${dataroomId}/settings?section=notifications`,
      icon: BellIcon,
    },
    {
      title: "Downloads",
      href: `/datarooms/${dataroomId}/settings?section=downloads`,
      icon: DownloadIcon,
    },
    {
      title: "File Permissions",
      href: `/datarooms/${dataroomId}/settings?section=file-permissions`,
      icon: ShieldIcon,
    },
    {
      title: "Dataroom Team",
      href: `/datarooms/${dataroomId}/settings?section=team`,
      icon: UsersIcon,
    },
    ...(isDataroomMember
      ? []
      : [
          {
            title: "Danger Zone",
            href: `/datarooms/${dataroomId}/settings?section=danger`,
            icon: TriangleAlertIcon,
          },
        ]),
  ];

  const navItems: DataroomNavItem[] = [
    {
      title: "Documents",
      href: `/datarooms/${dataroomId}/documents`,
      icon: FolderIcon,
      segment: "documents",
    },
    {
      title: "Permissions",
      href: `/datarooms/${dataroomId}?tab=permissions`,
      icon: ShieldCheckIcon,
      segment: "permissions",
      segments: ["permissions", "groups"],
      items: [
        {
          title: "Access links",
          href: `/datarooms/${dataroomId}?tab=permissions`,
          icon: LinkIcon,
        },
        {
          title: "Groups",
          href: `/datarooms/${dataroomId}/groups`,
          icon: UsersIcon,
        },
      ],
    },
    {
      title: "Participants",
      href: `/datarooms/${dataroomId}/participants`,
      icon: UserRoundIcon,
      segment: "participants",
    },
    {
      title: "Analytics",
      href: `/datarooms/${dataroomId}?tab=analytics`,
      icon: BarChart3Icon,
      segment: "analytics",
      items: [
        {
          title: "Overview",
          href: `/datarooms/${dataroomId}?tab=analytics`,
          icon: TableIcon,
        },
        {
          title: "Audit Log",
          href: `/datarooms/${dataroomId}?tab=audit-log`,
          icon: LogsIcon,
        },
      ],
    },
    {
      title: "Q&A",
      href: `/datarooms/${dataroomId}?tab=conversations`,
      icon: MessagesSquareIcon,
      segment: "conversations",
    },
    ...(isRequestListFeatureEnabled
      ? [
          {
            title: "Request List",
            href: `/datarooms/${dataroomId}?tab=tasks`,
            icon: ListChecksIcon,
            segment: "tasks",
          },
        ]
      : []),
    {
      title: "Branding",
      href: `/datarooms/${dataroomId}/settings?section=branding`,
      icon: BrushIcon,
      segment: "branding",
    },
    {
      title: "Settings",
      href: `/datarooms/${dataroomId}/settings`,
      icon: CogIcon,
      segment: "settings",
      items: settingsItems,
    },
  ];

  // The upstream `router.asPath` probes fold to pathname + search string.
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
  const base = `/datarooms/${dataroomId}`;
  const isFrozen = !!dataroom?.frozenAt;

  const isItemActive = (item: (typeof navItems)[number]) => {
    if (item.segment === "documents") {
      return (
        pathname.includes(`${base}/documents`) ||
        pathname.includes(`${base}/document/`) ||
        pathname === base
      );
    }
    const segments = item.segments ?? [item.segment];
    return segments.some((seg) => {
      switch (seg) {
        case "permissions":
          return tab === "permissions" || pathname.includes(`${base}/groups`);
        case "groups":
          return pathname.includes(`${base}/groups`);
        case "participants":
          return pathname.includes(`${base}/participants`);
        case "analytics":
          return tab === "analytics" || tab === "audit-log";
        case "conversations":
          return tab === "conversations";
        case "tasks":
          return tab === "tasks";
        case "branding":
          return pathname === `${base}/settings` && section === "branding";
        case "settings":
          return pathname === `${base}/settings` && section !== "branding";
        default:
          return currentUrl.includes(`${base}/${seg}`);
      }
    });
  };

  return (
    <>
      <SidebarHeader className="gap-y-3 pt-0">
        <div className="flex items-center gap-2">
          <Link
            href="/datarooms"
            className="group/back flex min-w-0 flex-1 items-center gap-2 rounded-lg text-foreground"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-transform duration-150 group-hover/back:-translate-x-0.5">
              <ChevronLeftIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <div className="flex items-center gap-1.5">
                <ScrollingText className="text-lg font-semibold leading-tight">
                  {settingsState?.internalName || dataroom?.name || "Loading..."}
                </ScrollingText>
                {isFrozen && (
                  <SnowflakeIcon className="h-4 w-4 shrink-0 text-blue-500" />
                )}
              </div>
              {settingsState?.internalName && dataroom?.name ? (
                <p className="truncate text-xs text-muted-foreground">
                  {dataroom.name}
                </p>
              ) : null}
            </div>
          </Link>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu className="space-y-0.5 text-foreground">
            {navItems.map((item) => {
              const active = isItemActive(item);
              const hasSubItems = item.items && item.items.length > 0;

              if (hasSubItems) {
                return (
                  <Collapsible key={item.title} asChild defaultOpen={active}>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        asChild
                        tooltip={item.title}
                        className={cn(
                          active &&
                            "rounded-md bg-gray-200 font-semibold dark:bg-secondary",
                        )}
                      >
                        <Link href={item.href}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuAction className="data-[state=open]:rotate-90">
                          <ChevronRight />
                          <span className="sr-only">Toggle</span>
                        </SidebarMenuAction>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub className="mr-0 pr-0">
                          {item.items!.map((subItem) => {
                            const isBaseSubItem = subItem.href === item.href;
                            const subActive = isBaseSubItem
                              ? currentUrl === subItem.href
                              : currentUrl === subItem.href ||
                                currentUrl.startsWith(subItem.href + "/");
                            return (
                              <SidebarMenuSubItem
                                key={subItem.title}
                                className={cn(
                                  subActive &&
                                    "rounded-md bg-gray-200 font-semibold dark:bg-secondary",
                                )}
                              >
                                <SidebarMenuSubButton asChild>
                                  <Link href={subItem.href}>
                                    {subItem.icon && (
                                      <subItem.icon className="h-4 w-4" />
                                    )}
                                    <span>{subItem.title}</span>
                                  </Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          })}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                );
              }

              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    tooltip={item.title}
                    className={cn(
                      active &&
                        "rounded-md bg-gray-200 font-semibold dark:bg-secondary",
                    )}
                  >
                    <Link href={item.href}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup>
          {!dataroom ? (
            <Skeleton className="h-8 w-full group-data-[collapsible=icon]:!size-8" />
          ) : isFrozen ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  asChild
                  variant="outline"
                  className="w-full group-data-[collapsible=icon]:!size-8 group-data-[collapsible=icon]:!p-2"
                  size="sm"
                >
                  <Link href={`${base}/settings?section=danger`}>
                    <SnowflakeIcon className="!size-4 shrink-0 text-blue-500 group-data-[collapsible=icon]:block" />
                    <span className="group-data-[collapsible=icon]:hidden">
                      View archive
                    </span>
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                align="center"
                hidden={state !== "collapsed" || isMobile}
              >
                View freeze archive
              </TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  className="w-full group-data-[collapsible=icon]:!size-8 group-data-[collapsible=icon]:!p-2"
                  size="sm"
                  onClick={() => setIsLinkSheetOpen(true)}
                >
                  <span className="group-data-[collapsible=icon]:hidden">
                    Share dataroom
                  </span>
                  <SendIcon className="hidden !size-4 shrink-0 group-data-[collapsible=icon]:block" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                align="center"
                hidden={state !== "collapsed" || isMobile}
              >
                Share dataroom
              </TooltipContent>
            </Tooltip>
          )}
        </SidebarGroup>
      </SidebarContent>

      <DataroomLinkSheet
        isOpen={isLinkSheetOpen}
        setIsOpen={setIsLinkSheetOpen}
        dataroomId={dataroomId}
      />
    </>
  );
}
