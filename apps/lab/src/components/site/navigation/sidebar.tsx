import { Wordmark } from "@audio-ui/brand/wordmark";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/ssr";
import { Link, useLocation } from "@tanstack/react-router";
import { useCallback } from "react";
import { HotkeyKbd } from "@/components/site/hotkey-kbd";
import { ModeSwitcher } from "@/components/site/navigation/mode-switcher";
import { Shortcuts } from "@/components/site/navigation/shortcuts";
import { useLab } from "@/components/site/providers/lab-provider";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { DEVICES, groupByCategory } from "@/lib/devices";
import { HOTKEYS } from "@/lib/hotkeys";

export function LabSidebar() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { setCommandOpen } = useLab().actions;
  const groups = groupByCategory(DEVICES);
  const openSearch = useCallback(() => setCommandOpen(true), [setCommandOpen]);

  return (
    <Sidebar className="bg-transparent group-data-[side=left]:border-r-0 **:data-[slot=sidebar-inner]:bg-transparent">
      <SidebarHeader className="gap-2">
        <div className="flex items-center justify-between">
          <Button
            className="w-fit pl-2"
            nativeButton={false}
            render={
              <Link
                aria-label="audio/ui lab, home"
                className="flex items-center"
                draggable={false}
                to="/"
              >
                <Wordmark className="text-foreground text-xl" tag="lab" />
              </Link>
            }
            variant="ghost"
          />
          <ModeSwitcher />
        </div>
        <Button
          className="w-full justify-between bg-foreground/8 pr-1.5 font-normal hover:bg-foreground/12"
          onClick={openSearch}
          variant="secondary"
        >
          <span className="flex items-center gap-2 text-muted-foreground">
            <MagnifyingGlassIcon aria-hidden />
            Search devices
          </span>
          <HotkeyKbd className="border" hotkey={HOTKEYS.search} />
        </Button>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.category}>
            <SidebarGroupLabel>{group.category}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.devices.map((device) => (
                  <SidebarMenuItem key={device.slug}>
                    <SidebarMenuButton
                      isActive={pathname === `/${device.slug}`}
                      render={
                        <Link params={{ device: device.slug }} to="/$device">
                          {device.title}
                        </Link>
                      }
                    />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      {/* Keys have no use on a touch screen, where this sidebar is a sheet. */}
      <SidebarFooter className="max-md:hidden">
        <Shortcuts />
      </SidebarFooter>
    </Sidebar>
  );
}
