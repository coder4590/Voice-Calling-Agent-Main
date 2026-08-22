import {
  Activity,
  BarChart3,
  Bot,
  CreditCard,
  FileText,
  Headphones,
  KeyRound,
  LayoutDashboard,
  Library,
  Phone,
  Settings,
  Shield,
  Users,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  description?: string;
};

export type NavigationGroup = {
  label: string;
  items: NavigationItem[];
};

export const navigationGroups: NavigationGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        label: "Dashboard",
        href: "/app",
        icon: LayoutDashboard,
        description: "Overview of your voice operation",
      },
      {
        label: "Agents",
        href: "/app/agents",
        icon: Bot,
        description: "Build and manage voice agents",
      },
      {
        label: "Calls",
        href: "/app/calls",
        icon: Phone,
        description: "Monitor inbound and outbound calls",
      },
      {
        label: "Knowledge",
        href: "/app/knowledge",
        icon: Library,
        description: "Manage agent knowledge",
      },
      {
        label: "Tools",
        href: "/app/tools",
        icon: Wrench,
        description: "Configure agent capabilities",
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        label: "Analytics",
        href: "/app/analytics",
        icon: BarChart3,
        description: "Understand agent performance",
      },
      {
        label: "Activity",
        href: "/app/activity",
        icon: Activity,
        description: "Recent platform activity",
      },
      {
        label: "Transcripts",
        href: "/app/transcripts",
        icon: FileText,
        description: "Review conversations",
      },
    ],
  },
  {
    label: "Organization",
    items: [
      {
        label: "Team",
        href: "/app/team",
        icon: Users,
        description: "Manage organization members",
      },
      {
        label: "Security",
        href: "/app/security",
        icon: Shield,
        description: "Security and access controls",
      },
    ],
  },
  {
    label: "Commercial",
    items: [
      {
        label: "Billing",
        href: "/app/billing",
        icon: CreditCard,
        description: "Subscription and billing",
      },
    ],
  },
  {
    label: "System",
    items: [
      {
        label: "API & Keys",
        href: "/app/api-keys",
        icon: KeyRound,
        description: "Manage API credentials",
      },
      {
        label: "Settings",
        href: "/app/settings",
        icon: Settings,
        description: "Application settings",
      },
      {
        label: "Support",
        href: "/app/support",
        icon: Headphones,
        description: "Get help",
      },
    ],
  },
];
