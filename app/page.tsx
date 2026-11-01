import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { homeForRole } from "@/lib/roles";

export default async function Home() {
  const user = await getCurrentUser();
  
  if (user) {
    redirect(homeForRole(user.role));
  } else {
    redirect("/auth/login");
  }
}
