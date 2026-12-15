import type { Role } from "@prisma/client";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "LayoutDashboard"
    | "PhoneCall"
    | "Briefcase"
    | "UserCheck"
    | "CalendarCheck"
    | "Layers"
    | "FileText"
    | "FileSignature"
    | "LifeBuoy"
    | "Users"
    | "BarChart3"
    | "Settings";
  roles: Role[];
  mobilePrimary?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/",
    icon: "LayoutDashboard",
    roles: ["ADMIN", "CALLING_EMPLOYEE", "COMPLIANCE"],
    mobilePrimary: true,
  },
  {
    label: "Workspace",
    href: "/workspace",
    icon: "PhoneCall",
    roles: ["CALLING_EMPLOYEE", "ADMIN"],
    mobilePrimary: true,
  },
  {
    label: "Leads Pool",
    href: "/leads",
    icon: "Briefcase",
    roles: ["ADMIN"],
    mobilePrimary: true,
  },
  {
    label: "Clients",
    href: "/clients",
    icon: "UserCheck",
    roles: ["ADMIN", "CALLING_EMPLOYEE", "COMPLIANCE"],
    mobilePrimary: true,
  },
  {
    label: "Attendance",
    href: "/attendance",
    icon: "CalendarCheck",
    roles: ["ADMIN", "CALLING_EMPLOYEE", "COMPLIANCE"],
    mobilePrimary: true,
  },
  {
    label: "Services",
    href: "/services",
    icon: "Layers",
    roles: ["ADMIN"],
  },
  {
    label: "Invoices",
    href: "/invoices",
    icon: "FileText",
    roles: ["ADMIN"],
  },
  {
    label: "Agreements",
    href: "/agreements",
    icon: "FileSignature",
    roles: ["ADMIN", "COMPLIANCE"],
    mobilePrimary: true,
  },
  {
    label: "Support",
    href: "/tickets",
    icon: "LifeBuoy",
    roles: ["ADMIN", "CALLING_EMPLOYEE"],
  },
  {
    label: "Employees",
    href: "/employees",
    icon: "Users",
    roles: ["ADMIN"],
  },
  {
    label: "Reports",
    href: "/reports",
    icon: "BarChart3",
    roles: ["ADMIN"],
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "Settings",
    roles: ["ADMIN"],
  },
];

