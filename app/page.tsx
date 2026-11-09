import { redirect } from "next/navigation";
import { getAuthenticatedUser } from '@/lib/current-user';
import { homeForRole } from '@/lib/roles';

export default async function Home() {
  const user = await getAuthenticatedUser();
  
  if (user) {
    redirect(user.workspaceReady ? homeForRole(user.role) : '/workspace-setup');
  } else {
    redirect("/auth/login");
  }
}
