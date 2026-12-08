import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import AuthWrapper from "@/components/AuthWrapper";

export default function SettingsRootLayout() {
  return (
    <AuthWrapper>
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </AuthWrapper>
  );
}
