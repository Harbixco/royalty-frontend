// components/FlaggedOverlay.tsx
import React from "react";

interface Props {
  isVisible: boolean;
}

const FlaggedOverlay: React.FC<Props> = ({ isVisible }) => {
  if (!isVisible) return null;

  return (
    // Increased px-4 and py-1.5, and text-xs for a larger badge
    <span className="inline-flex items-center gap-2 rounded-full bg-red-100 px-20 py-1.5 text-xs font-bold uppercase tracking-wider text-red-600">
      {/* Increased size from size-2 to size-3 */}
      <span className="relative flex size-5 pt-1">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-75"></span>
        <span className="relative inline-flex size-3 rounded-full bg-red-500"></span>
      </span>
      PENDING
    </span>
  );
};

export default FlaggedOverlay;
