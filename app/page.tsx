import { redirect } from "next/navigation";
<<<<<<< HEAD
import { getCurrentUser } from "@/lib/current-user";
import { homeForRole } from "@/lib/roles";

export default async function Home() {
  const user = await getCurrentUser();
  
  if (user) {
    redirect(homeForRole(user.role));
=======
import { getAuthenticatedUser } from '@/lib/current-user';
import { homeForRole } from '@/lib/roles';

export default async function Home() {
  const user = await getAuthenticatedUser();
  
  if (user) {
    redirect(user.workspaceReady ? homeForRole(user.role) : '/workspace-setup');
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107
  } else {
    redirect("/auth/login");
  }
}
