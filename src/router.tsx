import { createBrowserRouter } from "react-router";

import { AppShell } from "./layout/AppShell.js";
import { CertificatePage } from "./pages/CertificatePage.js";
import { ClaimDetails } from "./pages/ClaimDetails.js";
import { InboxClaim } from "./pages/InboxClaim.js";
import { Credentials } from "./pages/Credentials.js";
import { DevHybrid, DevNetwork } from "./pages/Dev.js";
import { Inbox } from "./pages/Inbox.js";
import { Landing } from "./pages/Landing.js";
import { NewClaim } from "./pages/NewClaim.js";
import { NotFound, RouteError } from "./pages/NotFound.js";
import { Verify } from "./pages/Verify.js";
import { VerifyResult } from "./pages/VerifyResult.js";

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { path: "/", element: <Landing /> },
      { path: "/verify", element: <Verify /> },
      { path: "/verify/:certId", element: <VerifyResult /> },
      { path: "/credentials", element: <Credentials /> },
      { path: "/credentials/new", element: <NewClaim /> },
      { path: "/claims/:claimId", element: <ClaimDetails /> },
      { path: "/certificates/:certHash", element: <CertificatePage /> },
      { path: "/inbox", element: <Inbox /> },
      { path: "/inbox/:claimId", element: <InboxClaim /> },
      { path: "/dev/hybrid", element: <DevHybrid /> },
      { path: "/dev/network", element: <DevNetwork /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
