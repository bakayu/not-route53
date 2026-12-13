import Button, { type ButtonProps } from "@cloudscape-design/components/button";
import { useRouter } from "next/navigation";

export function NavButton({ href, ...props }: ButtonProps) {
  const router = useRouter();
  return (
    <Button
      {...props}
      href={href}
      onFollow={(event) => {
        if (href) {
          event.preventDefault();
          router.push(href);
        }
      }}
    />
  );
}
