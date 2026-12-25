import {
  Layers,
  LayoutTemplate,
  Wallet,
  Warehouse,
  Users2,
  Users,
  Settings,
  Sprout,
} from "lucide-react";
import type { NavSection } from "./sideNavData.types";

export const sideNavData: NavSection[] = [
  {
    id: "menu",
    title: "MAIN MENU",
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: Layers,
        path: "/dashboard",
      },
      
      {
        id: "cms",
        label: "CMS",
        icon: LayoutTemplate,
        subItems: [
          { label: "Pages", otherSub: [] },
        ],
      },
      {
        id: "inventory",
        label: "Inventory",
        icon: Warehouse,
        subItems: [
          { label: "Products", path: "/admin/products" },
          { label: "Orders", path: "/admin/orders" },
          { label: "Invoices", path: "/ecommerce/invoices" },
          { label: "Stock", path: "/stock" },
        ],
      },
      {
        id: "customers",
        label: "Customers",
        icon: Users2,
        path: "/admin/customers",
      },
      { id: "sales", label: "Sales", icon: Wallet, path: "/sales" },
      {
        id: "hr",
        label: "HR Management",
        icon: Users,
        subItems: [
          { label: "Overview", path: "/admin/hr/dashboard" },
          { label: "Departments", path: "/admin/hr/departments" },
          { label: "Employee Profiles", path: "/admin/hr/employees" },
          { label: "Leave Management", path: "/admin/hr/leave" },
          { label: "Payroll", path: "/admin/hr/payroll" },
          { label: "Performance", path: "/admin/hr/performance" },
          { label: "Training & Development", path: "/admin/hr/training" },
          { label: "Health & Safety", path: "/admin/hr/health-safety" },
          { label: "Insurance", path: "/admin/hr/insurance" },
        ],
      },
      {
        id: "farm",
        label: "Farm Management",
        icon: Sprout,
        subItems: [
          { label: "Farm Dashboard", path: "/admin/farm/dashboard" },
          { label: "Farm Profile & Land", path: "/admin/farm/profile" },
          { label: "Farm Inputs", path: "/admin/farm/inputs" },
          { label: "Crop Planning", path: "/admin/farm/crop-planning" },
          { label: "Harvest History", path: "/admin/farm/harvest-history" },
          { label: "Input Usage History", path: "/admin/farm/input-usage-history" },
          { label: "Pest & Disease", path: "/admin/farm/pest-disease" },
          { label: "Equipment", path: "/admin/farm/equipment" },
          { label: "Farm Finances", path: "/admin/farm/finances" },
          { label: "Risk Assessment", path: "/admin/farm/risk-assessment" },
        ],
      },
      {
        id: "settings",
        label: "Settings",
        icon: Settings,
        subItems: [
          // { label: "Notifications", path: "/notifications" },
          { label: "Global Settings", path: "/settings" },
          { label: "Notification Settings", path: "/admin/notification-settings" },
          { label: "User Access & Controls", path: "/admin/users" },
          { label: "Team Management", path: "/admin/team" },
        ],
      },
    ],
  },
];

