import { Navigate, useLocation } from "react-router-dom";

export default function AuthWelcomePage() {
    const location = useLocation();
    return <Navigate to={`/auth/login${location.search}`} replace />;
}