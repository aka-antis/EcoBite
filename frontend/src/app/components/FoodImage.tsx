import { useState } from 'react';
import { Leaf } from 'lucide-react';

export default function FoodImage({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div role="img" aria-label={`${alt} — photo unavailable`} className={`flex items-center justify-center bg-green-100 text-primary ${className}`}>
      <Leaf aria-hidden="true" className="h-12 w-12 shrink-0" />
      <span className="ml-3 text-sm">Fresh food, less waste</span>
    </div>
  ) : <img src={src} alt={alt} onError={() => setFailed(true)} className={className} />;
}
