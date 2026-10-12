type LoadingIndicatorProps = {
  label: string;
  className?: string;
};

export function LoadingSpinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  );
}

export function LoadingIndicator({ label, className = '' }: LoadingIndicatorProps) {
  return (
    <div role="status" className={`flex items-center justify-center gap-2 text-sm text-gray-600 ${className}`}>
      <LoadingSpinner className="h-5 w-5 text-[#36a9a1]" />
      <span>{label}</span>
    </div>
  );
}
