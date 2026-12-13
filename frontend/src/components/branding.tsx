import Image from "next/image";

export function AwsLogo({ width }: { width: number }) {
  return (
    <Image
      src="/aws.svg"
      alt="AWS"
      width={width}
      height={Math.round((width * 296) / 478)}
    />
  );
}

export const disclaimer =
  "Route53 Clone is not affiliated with or endorsed by Amazon Web Services (AWS).";
