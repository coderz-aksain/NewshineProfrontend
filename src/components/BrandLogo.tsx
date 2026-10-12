import logo from '@/Newlineshinepro logo.png';

export function BrandLogo({ className, alt = 'New Shine Pro' }: { className: string; alt?: string }) {
  return <img src={logo} alt={alt} className={`object-contain ${className}`} />;
}
