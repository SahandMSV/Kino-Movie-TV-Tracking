import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { NotFoundView } from "@/components/common/not-found-view";
import { getTranslate } from "@/tolgee/server";

export default async function ProfileNotFound() {
  const session = await auth();
  const t = await getTranslate();

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session?.user ?? null} />
      <main className='flex-1'>
        <NotFoundView
          title={t("social.profile_not_found")}
          description={t("social.profile_not_found_desc")}
        />
      </main>
    </div>
  );
}
