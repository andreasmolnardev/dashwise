import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

const MetadesignLayout = lazy(() => import("./MetadesignLayout"));
const MetadesignHomePage = lazy(() => import("./pages/MetadesignHomePage"));
const DesignSystemPage = lazy(() => import("./pages/DesignSystemPage"));
const ComponentShowcasePage = lazy(() => import("./pages/ComponentShowcasePage"));
const ProposalsIndexPage = lazy(() => import("./pages/ProposalsIndexPage"));
const ProposalPage = lazy(() => import("./pages/ProposalPage"));

export const metadesignRoutes: RouteObject[] = [
  {
    path: "metadesign",
    element: <MetadesignLayout />,
    children: [
      { index: true, element: <MetadesignHomePage /> },
      { path: "design-system", element: <DesignSystemPage /> },
      { path: "components/:slug", element: <ComponentShowcasePage /> },
      { path: "proposals", element: <ProposalsIndexPage /> },
      { path: "proposals/:slug", element: <ProposalPage /> },
    ],
  },
];
