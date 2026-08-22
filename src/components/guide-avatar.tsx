import Image from "next/image";

type Variant = "hero" | "bust" | "mark";

const VARIANT_STYLES: Record<Variant, { className: string; sizes: string; objectPosition: string }> = {
  hero: { className: "rounded-lg", sizes: "(min-width: 1024px) 480px, 100vw", objectPosition: "50% 15%" },
  bust: { className: "rounded-full", sizes: "160px", objectPosition: "50% 20%" },
  mark: { className: "rounded-full", sizes: "40px", objectPosition: "50% 18%" },
};

export function GuideAvatar({
  variant,
  decorative = false,
  className = "",
}: {
  variant: Variant;
  decorative?: boolean;
  className?: string;
}) {
  const styles = VARIANT_STYLES[variant];
  return (
    <Image
      src="/guide/elder-guide.jpg"
      alt={decorative ? "" : "The guide: a portrait of an elder healer wearing saffron robes and a rudraksha mala"}
      width={1024}
      height={1024}
      priority={variant === "hero"}
      loading={variant === "hero" ? undefined : "eager"}
      sizes={styles.sizes}
      className={`${styles.className} ${className} object-cover`}
      style={{ objectPosition: styles.objectPosition }}
    />
  );
}
