import { Star } from 'lucide-react';

export function StarRating({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const fillPercent = Math.max(0, Math.min(1, rating - (star - 1))) * 100;
        return (
          <div key={star} className="relative" style={{ width: size, height: size }}>
            <Star size={size} className="absolute text-gray-300" fill="currentColor" />
            <div className="absolute overflow-hidden" style={{ width: `${fillPercent}%` }}>
              <Star size={size} className="text-[#ffa41c]" fill="currentColor" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
