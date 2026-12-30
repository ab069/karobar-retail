import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/noto-nastaliq-urdu/arabic-400.css";
import "@fontsource/noto-nastaliq-urdu/arabic-700.css";
import "karobar-core/ui/styles.css";
import {
  ActivityScreen, App, CustomersScreen, DrawerScreen, ItemsScreen, ReportsScreen, SalesScreen, SellScreen, SettingsScreen, StaffScreen, type Page,
} from "karobar-core/ui";
import { createRoot } from "react-dom/client";

const pages: Page[] = [
  { id: "sell", label: "Sell", needs: "sales.create", screen: SellScreen },
  { id: "sales", label: "Sales", needs: "sales.read", screen: SalesScreen },
  { id: "customers", label: "Customers", needs: "customers.read", screen: CustomersScreen },
  { id: "items", label: "Items", needs: "items.write", screen: ItemsScreen },
  { id: "drawer", label: "Drawer", needs: "shift.use", screen: DrawerScreen },
  { id: "reports", label: "Reports", needs: "reports.read", screen: ReportsScreen },
  { id: "activity", label: "Activity", needs: "audit.read", screen: ActivityScreen },
  { id: "staff", label: "Staff", needs: "staff.write", screen: StaffScreen },
  { id: "settings", label: "Settings", needs: "settings.write", screen: SettingsScreen },
];

createRoot(document.getElementById("root")!).render(<App product="Karobar Retail" pages={pages} />);
