import { RouterProvider } from "react-aria-components";
import { BrowserRouter, useNavigate } from "react-router";
import { AppRoutes } from "../routes/Routes.tsx";
import { DataProvider } from "../state/data.tsx";
import { ThemeProvider } from "../state/theme.tsx";
import { WidgetsProvider } from "../state/widgets.tsx";

function AriaRouter({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  return <RouterProvider navigate={(to, options) => navigate(to, options)}>{children}</RouterProvider>;
}

export function App() {
  return (
    <BrowserRouter>
      <AriaRouter>
        <ThemeProvider>
          <DataProvider>
            <WidgetsProvider>
              <AppRoutes />
            </WidgetsProvider>
          </DataProvider>
        </ThemeProvider>
      </AriaRouter>
    </BrowserRouter>
  );
}
