// The planner as one file you can open without a server.
import { createRoot } from "react-dom/client";
import Planner from "@/components/planner/Planner";
import { initTheme } from "@/components/planner/theme";

initTheme();
const root = document.getElementById("root")!;
createRoot(root).render(<Planner />);
