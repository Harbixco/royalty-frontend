import React, { useState } from "react";

interface CustomerAvatarProps {
  src?: string;
  name?: string;
  className?: string;
  sizeClassName?: string;
  fallbackPicture?: string;
}

const getInitials = (name?: string): string => {
  if (!name || !name.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Generates a consistent pleasant background color based on name string
const getColorFromName = (name?: string): string => {
  if (!name) return "bg-emerald-600";
  const colors = [
    "bg-emerald-600",
    "bg-blue-600",
    "bg-indigo-600",
    "bg-purple-600",
    "bg-amber-600",
    "bg-teal-600",
    "bg-cyan-600",
    "bg-rose-600",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

export const CustomerAvatar: React.FC<CustomerAvatarProps> = ({
  src,
  name,
  className = "",
  sizeClassName = "size-10 text-sm",
  fallbackPicture,
}) => {
  const [imageError, setImageError] = useState(false);
  const [triedFallback, setTriedFallback] = useState(false);
  const [currentSrc, setCurrentSrc] = useState<string | undefined>(src);

  // If primary image source changes, reset error state
  React.useEffect(() => {
    setCurrentSrc(src || fallbackPicture);
    setImageError(false);
    setTriedFallback(false);
  }, [src, fallbackPicture]);

  const initials = getInitials(name);
  const bgColor = getColorFromName(name);

  // Check if current source is non-empty string starting with http
  const hasValidUrl =
    currentSrc &&
    typeof currentSrc === "string" &&
    currentSrc.trim() !== "" &&
    currentSrc.startsWith("http");

  if (!hasValidUrl || imageError) {
    return (
      <div
        className={`flex items-center justify-center font-bold text-white shadow-inner rounded-full ${bgColor} ${sizeClassName} ${className}`}
        title={name || "Customer"}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={name || "Customer"}
      className={`rounded-full object-cover ${sizeClassName} ${className}`}
      onError={() => {
        // If initial src failed, try fallbackPicture once if available and different
        if (
          !triedFallback &&
          fallbackPicture &&
          fallbackPicture !== currentSrc &&
          fallbackPicture.startsWith("http")
        ) {
          setTriedFallback(true);
          setCurrentSrc(fallbackPicture);
        } else {
          setImageError(true);
        }
      }}
    />
  );
};

export default CustomerAvatar;
