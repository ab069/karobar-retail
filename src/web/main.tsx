import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/noto-nastaliq-urdu/arabic-400.css";
import "@fontsource/noto-nastaliq-urdu/arabic-700.css";
import "karobar-core/ui/styles.css";
import "./retail.css";
import {
  ActivityScreen, App, DrawerScreen, ReportsScreen, SalesScreen, SettingsScreen, StaffScreen, type Page,
} from "karobar-core/ui";
import { createRoot } from "react-dom/client";
import { ItemsScreen } from "./items.tsx";
import { SellScreen } from "./sell.tsx";
import { urdu } from "./urdu.ts";

const pages: Page[] = [
  { id: "sell", label: "Sell", needs: "sales.create", screen: SellScreen },
  { id: "sales", label: "Sales", needs: "sales.read", screen: SalesScreen },
  { id: "items", label: "Items", needs: "items.write", screen: ItemsScreen },
  { id: "drawer", label: "Drawer", needs: "shift.use", screen: DrawerScreen },
  { id: "reports", label: "Reports", needs: "reports.read", screen: ReportsScreen },
  { id: "activity", label: "Activity", needs: "audit.read", screen: ActivityScreen },
  { id: "staff", label: "Staff", needs: "staff.write", screen: StaffScreen },
  { id: "settings", label: "Settings", needs: "settings.write", screen: SettingsScreen },
];

createRoot(document.getElementById("root")!).render(<App product="Karobar Retail" pages={pages} phrases={urdu} />);
