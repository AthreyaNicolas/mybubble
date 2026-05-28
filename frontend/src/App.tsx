import { useState } from "react";
import { AuthProvider, useAuth } from "./lib/auth";
import { ThemeProvider } from "./lib/theme";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Pricing } from "./pages/Pricing";
import { Dashboard } from "./pages/Dashboard";
import { Visit } from "./pages/Visit";

type Route =
  | { name: "landing" }
  | { name: "login" }
  | { name: "pricing" }
  | { name: "dashboard" }
  | { name: "visit"; ownerId: string };

function Shell() {
  const { session, loading } = useAuth();
  const [route, setRoute] = useState<Route>({ name: "landing" });

  function go(r: string) {
    if (r === "visit") return; // visit needs ownerId; use goVisit
    setRoute({ name: r as Route["name"] } as Route);
  }
  function goVisit(ownerId: string) {
    setRoute({ name: "visit", ownerId });
  }

  if (loading) {
    return (
      <div className="h-full grid place-items-center text-ink-300">
        <div className="animate-pulse text-sm tracking-widest">LOADING</div>
      </div>
    );
  }

  if (session && (route.name === "landing" || route.name === "login")) {
    return <Dashboard go={go} goVisit={goVisit} />;
  }

  switch (route.name) {
    case "login":     return <Login go={go} />;
    case "pricing":   return <Pricing go={go} />;
    case "dashboard": return <Dashboard go={go} goVisit={goVisit} />;
    case "visit":
      return (
        <Visit
          ownerId={route.ownerId}
          goHome={() => setRoute({ name: "dashboard" })}
        />
      );
    default:          return <Landing go={go} />;
  }
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </ThemeProvider>
  );
}
