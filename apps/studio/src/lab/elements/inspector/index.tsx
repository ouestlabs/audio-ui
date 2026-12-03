import {
  CodeIcon,
  RobotIcon,
  SlidersHorizontalIcon,
} from "@phosphor-icons/react";
import { useCallback } from "react";
import { Sidebar, SidebarContent, SidebarHeader } from "@/components/sidebar";
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  TabsTabIcon,
} from "@/components/ui/tabs";
import { useLab } from "@/lab/context";
import { AgentView } from "@/lab/elements/inspector/agent-view";
import { CodeView } from "@/lab/elements/inspector/code-view";
import { Settings } from "@/lab/elements/inspector/settings";
import { isTab } from "@/lab/lib/search";

const TABS = [
  { Icon: SlidersHorizontalIcon, label: "Settings", value: "settings" },
  { Icon: RobotIcon, label: "Agent view", value: "agent" },
  { Icon: CodeIcon, label: "Code", value: "code" },
];

/** The right sidebar: the settings of the bench, what the agent sees, and the component's code. */
export function Inspector() {
  const { actions, state } = useLab();
  const { setView } = actions;
  const choose = useCallback(
    (value: unknown) => {
      if (isTab(value)) {
        setView({ tab: value });
      }
    },
    [setView]
  );
  return (
    <Sidebar data-agent-hidden side="right" title="Inspector">
      <Tabs
        className="min-h-0 flex-1 gap-0"
        onValueChange={choose}
        value={state.tab}
      >
        <SidebarHeader className="@container px-3">
          <TabsList aria-label="Inspector">
            {TABS.map(({ Icon, label, value }) => (
              <TabsTab className="group/tab" key={value} value={value}>
                <TabsTabIcon>
                  <Icon weight="fill" />
                </TabsTabIcon>
                <span className="@max-xs:group-not-data-selected/tab:sr-only">
                  {label}
                </span>
              </TabsTab>
            ))}
          </TabsList>
        </SidebarHeader>
        <SidebarContent className="gap-0 p-0">
          <TabsPanel
            className="flex min-h-0 flex-col not-data-selected:hidden"
            keepMounted
            value="settings"
          >
            <Settings />
          </TabsPanel>
          <TabsPanel className="flex min-h-0 flex-col" value="agent">
            <AgentView />
          </TabsPanel>
          <TabsPanel className="flex min-h-0 flex-col" value="code">
            <CodeView />
          </TabsPanel>
        </SidebarContent>
      </Tabs>
    </Sidebar>
  );
}
