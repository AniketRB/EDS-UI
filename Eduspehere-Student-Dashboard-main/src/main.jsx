import { createRoot } from "react-dom/client";
import "./index.css";
import "react-toastify/dist/ReactToastify.css";
import App from "./App.jsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastContainer } from "react-toastify";
import { Provider } from "react-redux";
import store from "./store/store";
import { ErrorBoundary } from "react-error-boundary";
import { registerSW } from "virtual:pwa-register";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 60,
      retry: false,
    },
  },
});

const updateSW = registerSW({
  onNeedRefresh() {
    const shouldUpdate = confirm("A new version is available. Reload now?");
    if (shouldUpdate) updateSW(true);
  },
});

createRoot(document.getElementById("root")).render(
  <ErrorBoundary fallback={<div role="alert">Something went wrong</div>}>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <App />
        <ToastContainer
          autoClose={6000}
          position="bottom-right"
          hideProgressBar={true}
          newestOnTop={true}
          limit={3}
        />
      </QueryClientProvider>
    </Provider>
  </ErrorBoundary>
);
