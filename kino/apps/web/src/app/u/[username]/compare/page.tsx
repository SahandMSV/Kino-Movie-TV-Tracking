import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CompareView } from "@/components/features/profile/compare-view";
import { ProfileShell } from "@/components/features/profile/profile-shell";
import { getComparison } from "@/lib/social/compare";
import { getProfileContext } from "@/lib/social/profile";

type Props = {
  params: Promise<{ username: string }>;
};

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function CompareTastePage({ params }: Props) {
  const { username } = await params;
  const context = await getProfileContext(username);
  if (!context) notFound();
  if (!context.viewerId) redirect("/register");

  const comparison = await getComparison(context);
  if (!comparison) notFound();

  return (
    <ProfileShell profile={context.profile} tab={null}>
      <CompareView name={context.profile.name} comparison={comparison} />
    </ProfileShell>
  );
}
