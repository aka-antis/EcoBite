import { ArrowRight, Leaf, ShoppingBag, Heart, Check } from 'lucide-react';
import Brand from './Brand';
import FoodImage from './FoodImage';

export default function SplashScreen({ onComplete }: { onComplete: () => void }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-7 lg:px-12">
        <Brand />
        <span className="hidden text-sm font-semibold text-muted-foreground sm:block">Good food. A better tomorrow.</span>
      </header>
      <main className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-10 md:grid-cols-2 lg:px-12 lg:py-16">
        <div className="min-w-0">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-4 py-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Leaf className="h-4 w-4 shrink-0" aria-hidden="true" /> A little bite. A big difference.
          </div>
          <h1 className="mb-6 text-5xl font-extrabold leading-tight tracking-tight lg:text-7xl">Great food.<br />Less waste.<br /><span className="text-primary">More possibility.</span></h1>
          <p className="mb-8 max-w-md text-lg leading-relaxed text-muted-foreground">Discover delicious surplus food from your favorite local spots. Save up to 70% and give good food a second chance.</p>
          <button onClick={onComplete} className="flex items-center gap-8 rounded-2xl bg-primary px-7 py-4 font-bold text-white shadow-lg transition hover:bg-green-700">
            Find your next good bite <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
          </button>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" /> Local favorites. Smaller prices. Real impact.</p>
          <div className="mt-12 flex flex-wrap gap-6 border-t border-border pt-7">
            {[['Save more', ShoppingBag], ['Waste less', Leaf], ['Support local', Heart]].map(([label, Icon]) => {
              const ItemIcon = Icon as typeof Leaf;
              return <div key={String(label)} className="flex items-center gap-2 text-sm font-semibold"><ItemIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />{String(label)}</div>;
            })}
          </div>
        </div>
        <div className="relative min-w-0 pb-8 md:pl-6">
          <div className="absolute inset-4 rounded-full bg-green-100" />
          <FoodImage src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=85" alt="Colorful fresh vegetable bowl with avocado and grains" className="relative aspect-square w-full rounded-[3rem] object-cover" />
          <div className="absolute bottom-0 left-0 right-6 flex items-center gap-4 rounded-2xl border border-border bg-white p-5 shadow-xl lg:right-16">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-green-50 text-primary"><Leaf aria-hidden="true" className="h-6 w-6 shrink-0" /></span>
            <div><p className="font-extrabold">Too good to go to waste.</p><p className="mt-1 text-sm text-muted-foreground">Your next meal can make a difference.</p></div>
          </div>
          <span className="absolute right-0 top-8 rounded-2xl bg-secondary px-5 py-3 font-extrabold text-secondary-foreground shadow-lg">Up to 70% off</span>
        </div>
      </main>
      <footer className="mx-auto max-w-7xl px-6 py-7 text-sm text-muted-foreground lg:px-12">Made for a more mindful Cairo. <span className="ml-2">University project · Interactive demo</span></footer>
    </div>
  );
}
