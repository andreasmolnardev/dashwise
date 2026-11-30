import { Navigate, useSearchParams } from "react-router-dom";

export default function SettingsPagesPage() {
  const [searchParams] = useSearchParams();
  const page = searchParams.get("editPage") || "home";
  const editWidget = searchParams.get("editWidget");
  const widgetQuery = editWidget === null ? "" : `&editWidget=${encodeURIComponent(editWidget)}`;

  return <Navigate to={`/${page}?edit=1${widgetQuery}`} replace />;
}
