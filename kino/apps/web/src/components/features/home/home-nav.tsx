"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Bookmark,
  Clapperboard,
  LogOut,
  Search,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { useTranslate } from "@tolgee/react";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SearchModal } from "./search-modal";
import { getPendingRequestCount } from "@/lib/actions/social";
import { getUnreadNotificationCount } from "@/lib/actions/notifications";
import { cn } from "@/lib/utils";
import { glass } from "@/lib/glass";

type AppNavbarProps = {
  user?: {
    id?: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
};

export function AppNavbar({ user }: AppNavbarProps) {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const { t } = useTranslate();

  const [requestCount, setRequestCount] = useState(0);
  const [notifCount, setNotifCount] = useState(0);
  const pathname = usePathname();

  const isLoggedIn = !!user;
  const displayName = user?.name ?? user?.username ?? user?.email ?? "Account";
  const initials = (user?.name ?? user?.username ?? "K").slice(0, 2).toUpperCase();

  useEffect(() => {
    if (!isLoggedIn) return;
    let active = true;
    Promise.all([getPendingRequestCount(), getUnreadNotificationCount()]).then(
      ([requests, notifs]) => {
        if (active) {
          setRequestCount(requests);
          setNotifCount(notifs);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [isLoggedIn, pathname]);

  const handleLogout = async () => {
    await signOut({ redirect: false });
    toast.success(t("common.signed_out"), {
      description: t("common.signed_out_desc"),
    });
    router.refresh();
  };

  return (
    <>
      <header className={cn("sticky top-0 z-40 border-b", glass)}>
        <nav className='relative mx-auto flex h-14 max-w-6xl items-center px-4 sm:px-6'>
          <div className='flex min-w-0 flex-1 items-center'>
            <Link href='/' className='text-sm font-semibold tracking-tight'>
              Kino
            </Link>
          </div>

          <div className='absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'>
            <button
              type='button'
              onClick={() => setSearchOpen(true)}
              className='group border-border/70 bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground focus-visible:ring-ring flex h-9 items-center gap-2 rounded-full border pr-6 pl-4 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none'
              aria-label={t("nav.search")}
            >
              <Search className='size-3.5 shrink-0 opacity-70 transition-opacity group-hover:opacity-100' />
              <span className='hidden sm:inline'>{t("nav.search")}</span>
            </button>
          </div>

          <div className='flex flex-1 items-center justify-end gap-1.5 sm:gap-2'>
            <LanguageSwitcher />
            <ThemeToggle />

            {isLoggedIn ? (
              <>
                <Link
                  href='/activity'
                  aria-label={t("nav.activity")}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "hidden sm:inline-flex",
                  )}
                >
                  <Activity className='size-4' />
                </Link>

                <Link
                  href='/notifications'
                  aria-label={t("nav.notifications")}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "relative hidden sm:inline-flex",
                  )}
                >
                  <Bell className='size-4' />
                  {notifCount > 0 ? (
                    <span className='absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground'>
                      {notifCount > 9 ? "9+" : notifCount}
                    </span>
                  ) : null}
                </Link>

                <Link
                  href='/watchlist'
                  aria-label={t("nav.watchlist")}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "hidden sm:inline-flex",
                  )}
                >
                  <Bookmark className='size-4' />
                </Link>

                <Link
                  href='/progress'
                  aria-label={t("nav.progress")}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "hidden sm:inline-flex",
                  )}
                >
                  <Clapperboard className='size-4' />
                </Link>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    className={cn(
                      "relative flex size-9 items-center justify-center rounded-full outline-none",
                      "hover:bg-accent hover:text-accent-foreground",
                      "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                    )}
                    aria-label='Account menu'
                  >
                    <Avatar className='size-8'>
                      <AvatarImage src={user?.image ?? undefined} alt={displayName} />
                      <AvatarFallback className='text-xs font-medium'>{initials}</AvatarFallback>
                    </Avatar>
                    {requestCount > 0 ? (
                      <span className='bg-destructive ring-background absolute top-0.5 right-0.5 size-2.5 rounded-full ring-2' />
                    ) : null}
                  </DropdownMenuTrigger>

                  <DropdownMenuContent align='end' className='w-56'>
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className='font-normal'>
                        <div className='flex flex-col space-y-1'>
                          <p className='text-sm leading-none font-medium'>{displayName}</p>
                          {user?.username && (
                            <p className='text-muted-foreground text-xs leading-none'>
                              @{user.username}
                            </p>
                          )}
                        </div>
                      </DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      {user?.username ? (
                        <DropdownMenuItem onClick={() => router.push(`/@${user.username}`)}>
                          <UserRound className='mr-2 size-4' />
                          {t("nav.profile")}
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem
                        onClick={() =>
                          router.push(requestCount > 0 ? "/friends?tab=requests" : "/friends")
                        }
                      >
                        <Users className='mr-2 size-4' />
                        {t("nav.friends")}
                        {requestCount > 0 ? (
                          <span className='text-muted-foreground ml-auto text-xs tabular-nums'>
                            {requestCount}
                          </span>
                        ) : null}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => router.push("/settings")}>
                        <Settings className='mr-2 size-4' />
                        {t("nav.settings")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => router.push("/notifications")}>
                        <Bell className='mr-2 size-4' />
                        {t("nav.notifications")}
                        {notifCount > 0 ? (
                          <span className='text-muted-foreground ml-auto text-xs tabular-nums'>
                            {notifCount}
                          </span>
                        ) : null}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className='sm:hidden'
                        onClick={() => router.push("/activity")}
                      >
                        <Activity className='mr-2 size-4' />
                        {t("nav.activity")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className='sm:hidden'
                        onClick={() => router.push("/watchlist")}
                      >
                        <Bookmark className='mr-2 size-4' />
                        {t("nav.watchlist")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className='sm:hidden'
                        onClick={() => router.push("/progress")}
                      >
                        <Clapperboard className='mr-2 size-4' />
                        {t("nav.progress")}
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem
                        className='text-destructive focus:text-destructive'
                        onClick={handleLogout}
                      >
                        <LogOut className='mr-2 size-4' />
                        {t("nav.sign_out")}
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Link href='/register' className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  {t("nav.login")}
                </Link>
                <Link href='/register' className={buttonVariants({ size: "sm" })}>
                  {t("nav.register")}
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );

}