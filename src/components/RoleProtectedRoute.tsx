import { useAuth } from "./AuthProvider";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { PageLoader } from "./PageLoader";
import { useUserRole } from "@/hooks/useUserRole";

interface RoleProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: string[];
  redirectTo?: string;
}

export function RoleProtectedRoute({
  children,
  allowedRoles,
  redirectTo = "/",
}: RoleProtectedRouteProps) {
  const { loading: authLoading } = useAuth();
  const { userRole, isSuperAdmin, isAdmin, isLoading } = useUserRole();
  const navigate = useNavigate();

  const isAuthorized = Boolean(
    isSuperAdmin ||
      (isAdmin && allowedRoles.includes("admin")) ||
      (userRole && allowedRoles.includes(userRole))
  );

  const checking = authLoading || isLoading;

  useEffect(() => {
    if (!checking && !isAuthorized) {
      navigate(redirectTo);
    }
  }, [isAuthorized, checking, navigate, redirectTo]);

  if (checking) {
    return <PageLoader />;
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
}