import React from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";

// Latin subsets only. Fraunces (certificate titles) is declared in index.css from its Latin file.
import "@fontsource/geist-sans/latin-400.css";
import "@fontsource/geist-sans/latin-500.css";
import "@fontsource/geist-sans/latin-600.css";
import "@fontsource/geist-mono/latin-400.css";
import "./index.css";

import { router } from "./router.js";
import { WalletProvider } from "./state/wallet.js";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element #root not found");
}

createRoot(container).render(
  <React.StrictMode>
    <WalletProvider>
      <RouterProvider router={router} />
    </WalletProvider>
  </React.StrictMode>,
);
