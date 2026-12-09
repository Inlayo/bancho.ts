import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "@/App";
import { ApiError } from "@/lib/api/http";
import { AuthProvider } from "@/lib/auth";

import "@/index.css";

const googleFonts = document.createElement("link");
googleFonts.rel = "stylesheet";
googleFonts.href =
  "https://fonts.googleapis.com/css2?family=Sniglet:wght@400;800&display=swap";
googleFonts.crossOrigin = "anonymous";
document.head.appendChild(googleFonts);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        // 4xx responses (e.g. offline players) won't change on retry
        if (error instanceof ApiError && error.status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
