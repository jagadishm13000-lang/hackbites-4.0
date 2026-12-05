import { useState } from "react";
import { ImageOff } from "lucide-react";

interface ClinicalIllustrationProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export function ClinicalIllustration({
  src,
  alt,
  title,
  className = "",
}: ClinicalIllustrationProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-[#E8F1EF] border border-[#CBD5E1] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <ImageOff className="w-6 h-6 text-[#0F4C5C] mb-2" />
        <p className="text-xs font-medium text-[#0F4C5C]">{title}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
