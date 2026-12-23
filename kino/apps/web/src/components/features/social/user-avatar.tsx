import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
  name: string;
  image: string | null;
  className?: string;
};

export function UserAvatar({ name, image, className }: UserAvatarProps) {
  return (
    <Avatar className={cn("size-11", className)}>
      <AvatarImage src={image ?? undefined} alt={name} />
      <AvatarFallback className='font-medium'>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}
