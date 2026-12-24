import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { PrivacyForm } from "@/components/features/settings/privacy-form";
import { getPrivacyPageData } from "@/lib/actions/privacy";

export default async function PrivacySettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/register");

  const data = await getPrivacyPageData();
  if (!data) redirect("/register");

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session.user} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-2xl px-4 pt-10 sm:px-6'>
          <PrivacyForm
            settings={data.settings}
            statVisibility={data.statVisibility}
            muted={data.muted}
            blocked={data.blocked}
          />
        </div>
      </main>
    </div>
  );
}
