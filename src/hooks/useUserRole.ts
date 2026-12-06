import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { isAdminUser, isSuperAdminUser } from "@/utils/roles";

export function useUserRole() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const email = session?.user?.email;
  const isEmailSuperAdmin = isSuperAdminUser(email);

  const { data: userRole, isLoading } = useQuery({
    queryKey: ["user-role", userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();
      return profile?.role ?? null;
    },
    enabled: !!userId && !isEmailSuperAdmin,
    staleTime: 1000 * 60 * 30,
  });

  const isSuperAdmin = isEmailSuperAdmin || isSuperAdminUser(email, userRole);
  const isAdmin = isAdminUser(email, userRole);
  const isInventoryManager = userRole === "inventory_manager";
  const isUploader = userRole === "uploader";

  return {
    userRole: isEmailSuperAdmin ? "super_admin" : userRole ?? null,
    isLoading: !isEmailSuperAdmin && isLoading,
    isSuperAdmin,
    isAdmin,
    isInventoryManager,
    isUploader,
  };
}
