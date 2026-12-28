import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { NotificationsView } from "@/components/features/notifications/notifications-view";
import { getNotifications } from "@/lib/actions/notifications";
import { getViewerId } from "@/lib/social/session";

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function NotificationsPage() {
  const session = await auth();
  const viewerId = await getViewerId();
  if (!session?.user || !viewerId) redirect("/register");

  const data = await getNotifications(50);

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session.user} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-2xl px-4 pt-10 sm:px-6'>
          <NotificationsView items={data.items} unread={data.unread} />
        </div>
      </main>
    </div>
  );
}
