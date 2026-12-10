import {
  Activity,
  BarChart3,
  Bed,
  Brain,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Dumbbell,
  Flag,
  HeartPulse,
  Home,
  Info,
  ListChecks,
  MessageSquare,
  PersonStanding,
  RefreshCcw,
  Settings as SettingsIcon,
  Shield,
  ShoppingBasket,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { Settings } from "@/domain/types";

export interface NavItem {
  href: string;
  label: string;
  short?: string;
  icon: LucideIcon;
  group: "Today" | "Body" | "Health & mind" | "Insights" | "You";
  feature?: keyof Settings["features"];
  keywords?: string;
}

export const NAV: NavItem[] = [
  { href: "/", label: "DANG Today", short: "Today", icon: Home, group: "Today", keywords: "dashboard home" },
  { href: "/check-in", label: "Daily check-in", icon: CheckCircle2, group: "Today", keywords: "mood energy sleep" },
  { href: "/conquer", label: "Conquer Your Day", icon: Flag, group: "Today", keywords: "priorities" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, group: "Today", keywords: "planner schedule events" },
  { href: "/habits", label: "Habits", icon: ListChecks, group: "Today" },
  { href: "/fuel", label: "DANG Fuel", short: "Fuel", icon: UtensilsCrossed, group: "Body", feature: "nutrition", keywords: "food nutrition calories protein water hydration" },
  { href: "/fuel/plan", label: "Meal planner & groceries", icon: ShoppingBasket, group: "Body", feature: "nutrition", keywords: "grocery pantry budget on the road" },
  { href: "/strong", label: "DANG Strong", short: "Strong", icon: Dumbbell, group: "Body", keywords: "workout gym programme exercises" },
  { href: "/move", label: "DANG Move", short: "Move", icon: Activity, group: "Body", keywords: "steps walking cardio movement breaks desk" },
  { href: "/recovery", label: "DANG Recovery", icon: RefreshCcw, group: "Body", keywords: "physio physiotherapy rehab" },
  { href: "/rest", label: "DANG Rest", short: "Rest", icon: Bed, group: "Body", keywords: "sleep" },
  { href: "/body", label: "My Body & Movement", icon: PersonStanding, group: "Body", keywords: "injury restrictions limitations" },
  { href: "/progress", label: "DANG Progress", icon: TrendingUp, group: "Body", keywords: "weight measurements photos victories" },
  { href: "/health", label: "DANG Health", icon: Stethoscope, group: "Health & mind", feature: "medical", keywords: "medications labs blood tests conditions thyroid asthma appointments" },
  { href: "/mind", label: "DANG Mind", icon: Brain, group: "Health & mind", keywords: "mood stress wellbeing" },
  { href: "/journal", label: "DANG Journal", icon: BookOpen, group: "Health & mind", feature: "journal" },
  { href: "/goals", label: "Goals & milestones", icon: Sparkles, group: "Insights" },
  { href: "/insights", label: "DANG Insights", icon: BarChart3, group: "Insights", keywords: "reports analytics review weekly monthly" },
  { href: "/assistant", label: "Assistant", icon: MessageSquare, group: "Insights", keywords: "ai ask" },
  { href: "/tools", label: "Calculators", icon: Calculator, group: "Insights", keywords: "bmi bmr tdee 1rm" },
  { href: "/together", label: "DANG Together", icon: Users, group: "You", keywords: "partner family share" },
  { href: "/knows", label: "What DANG IT. knows", icon: ClipboardList, group: "You", keywords: "profile facts" },
  { href: "/life-changed", label: "Life changed", icon: HeartPulse, group: "You" },
  { href: "/privacy", label: "Privacy centre", icon: Shield, group: "You", keywords: "export delete backup data" },
  { href: "/settings", label: "Settings", icon: SettingsIcon, group: "You" },
  { href: "/status", label: "Capabilities & status", icon: Info, group: "You", keywords: "feature status roadmap" },
];

export const GROUPS = ["Today", "Body", "Health & mind", "Insights", "You"] as const;
