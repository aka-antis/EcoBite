import { Leaf } from 'lucide-react';

export default function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 ${light ? 'text-white' : 'text-primary'}`}>
      <span className={`flex size-10 items-center justify-center rounded-2xl ${light ? 'bg-white/15' : 'bg-primary text-white'}`}>
        <Leaf aria-hidden="true" className="h-6 w-6 shrink-0" />
      </span>
      <span className="text-2xl font-extrabold tracking-tight">eco<span className={light ? 'text-white' : 'text-foreground'}>bite</span><span className="text-secondary">.</span></span>
    </div>
  );
}
