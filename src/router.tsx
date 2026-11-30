import { createBrowserRouter } from "react-router";

import { PublicLayout } from "./layout/PublicLayout.js";
import { WorkspaceLayout } from "./layout/WorkspaceLayout.js";
import { CertificatePage } from "./pages/CertificatePage.js";
import { ClaimDetails } from "./pages/ClaimDetails.js";
import { Credentials } from "./pages/Credentials.js";
import { DevHybrid, DevNetwork } from "./pages/Dev.js";
import { Inbox } from "./pages/Inbox.js";
import { InboxClaim } from "./pages/InboxClaim.js";
import { Landing } from "./pages/Landing.js";
import { NewClaim } from "./pages/NewClaim.js";
import { NotFound, RouteError } from "./pages/NotFound.js";
import { Verify } from "./pages/Verify.js";
import { VerifyResult } from "./pages/VerifyResult.js";

/** Same routes as before; only the layout around them changed. */
export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        // Public: home, verification, certificates, 404.
        element: <PublicLayout />,
        children: [
          { path: "/", element: <Landing /> },
          { path: "/verify", element: <Verify /> },
          { path: "/verify/:certId", element: <VerifyResult /> },
          { path: "/certificates/:certHash", element: <CertificatePage /> },
          { path: "*", element: <NotFound /> },
        ],
      },
      {
        // Workspace: holder and issuer pages, developer tools.
        element: <WorkspaceLayout />,
        children: [
          { path: "/credentials", element: <Credentials /> },
          { path: "/credentials/new", element: <NewClaim /> },
          { path: "/claims/:claimId", element: <ClaimDetails /> },
          { path: "/inbox", element: <Inbox /> },
          { path: "/inbox/:claimId", element: <InboxClaim /> },
          { path: "/dev/hybrid", element: <DevHybrid /> },
          { path: "/dev/network", element: <DevNetwork /> },
        ],
      },
    ],
  },
]);
