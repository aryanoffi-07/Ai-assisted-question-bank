import Link from "next/link";

export default function BrandLogo({
  href = "/",
  dark = true,
  stacked = false,
}) {
  const institutionColor = dark ? "text-white" : "text-gray-900";
  const qbankColor = dark ? "text-[#60A5FA]" : "text-[#1D4ED8]";

  return (
    <Link
      href={href}
      className={`inline-flex ${
        stacked ? "flex-col leading-tight" : "items-center gap-1.5"
      } font-bold tracking-tight`}
    >
      <span className={`text-base sm:text-lg ${institutionColor}`}>
        [LPU]
      </span>
      <span className={`text-base sm:text-lg ${qbankColor}`}>QBank</span>
    </Link>
  );
}
