import { ArrowLeft, Star, MapPin, Clock, Heart, ShoppingBag, Leaf } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Listing } from '../api/client';
import FoodImage from './FoodImage';

export default function FoodDetailsScreen({
  onBack,
  onAddToCart,
  food,
}: {
  onBack: () => void;
  onAddToCart: (quantity: number) => void;
  food: Listing;
}) {
  const [saved, setSaved] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const soldOut = food.availableQuantity <= 0;
  const discountPct = Math.round((1 - food.discountedPrice / food.originalPrice) * 100);

  return (
    <div className="min-h-screen bg-background pb-32">
      <div className="relative">
        <FoodImage src={food.imageUrl} alt={food.name} className="h-80 w-full object-cover" />
        <button
          onClick={onBack}
          aria-label="Back to marketplace"
          className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-lg backdrop-blur-sm"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          aria-label="Save meal"
          aria-pressed={saved}
          onClick={() => setSaved(!saved)}
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-lg"
        >
          <Heart className={`h-5 w-5 ${saved ? 'fill-primary text-primary' : ''}`} />
        </button>
        <div
          className={`absolute bottom-4 left-4 flex items-center gap-2 rounded-full px-4 py-2 text-sm text-white shadow-lg ${
            soldOut ? 'bg-red-600' : 'bg-green-600'
          }`}
        >
          <Leaf className="h-4 w-4" />
          <span>{soldOut ? 'Sold out today' : `${food.availableQuantity} left - Act fast!`}</span>
        </div>
      </div>

      <div className="relative z-10 -mt-6 rounded-t-3xl bg-white shadow-xl">
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between">
            <div className="flex-1">
              <h2 className="mb-2 text-3xl font-extrabold tracking-tight">{food.name}</h2>
              <p className="mb-2 text-muted-foreground">{food.restaurantName}</p>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-orange-500 text-orange-500" />
                  <span>
                    {food.restaurantRating} ({food.ratingCount} reviews)
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-green-600" />
                  <span>{food.distanceKm} km away</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-6 rounded-2xl border border-green-200 bg-gradient-to-r from-green-50 to-orange-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="mb-1 text-sm text-muted-foreground">Original Price</p>
                <p className="text-2xl text-muted-foreground line-through">{food.originalPrice} EGP</p>
              </div>
              <div className="text-right">
                <p className="mb-1 text-sm text-green-700">Your Price</p>
                <p className="text-4xl font-bold text-green-600">{food.discountedPrice} EGP</p>
              </div>
            </div>
            <div className="rounded-xl bg-green-600 px-3 py-2 text-center text-sm text-white">
              Save {food.originalPrice - food.discountedPrice} EGP ({discountPct}% off) and help reduce food waste!
            </div>
          </div>

          <div className="mb-6">
            <h4 className="mb-2 font-bold">Description</h4>
            <p className="leading-relaxed text-muted-foreground">
              {food.description} Please confirm allergens directly with the restaurant before ordering.
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-muted p-4">
              <div className="mb-2 flex items-center gap-2">
                <Clock className="h-5 w-5 text-green-600" />
                <h5 className="text-sm font-semibold">Pickup Window</h5>
              </div>
              <p className="text-sm text-muted-foreground">{food.pickupWindow}</p>
              <p className="mt-1 text-xs text-muted-foreground">Today</p>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <div className="mb-2 flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-orange-600" />
                <h5 className="text-sm font-semibold">Live Stock</h5>
              </div>
              <p className="text-sm text-muted-foreground">{food.availableQuantity} portions</p>
              <p className="mt-1 text-xs text-muted-foreground">Verified atomically on checkout</p>
            </div>
          </div>

          <div className="mb-6 rounded-2xl border border-green-200 bg-green-50 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-green-600">
                <Leaf className="h-5 w-5 text-white" />
              </div>
              <div>
                <h5 className="mb-1 text-sm font-semibold text-green-700">Environmental Impact</h5>
                <p className="text-xs text-green-700">
                  Rescuing {quantity} meal(s) avoids approximately {(quantity * 2.5).toFixed(1)} kg of CO₂ emissions.
                </p>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <h4 className="mb-2 font-bold">Pickup Location</h4>
            <div className="rounded-2xl bg-muted p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm">
                  <MapPin className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{food.restaurantName}</p>
                  <p className="text-xs text-muted-foreground">
                    {food.address} · {food.distanceKm} km from your location
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 mx-auto max-w-3xl border-t border-border bg-white p-4 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border-2 border-green-500 px-2 py-1.5">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted font-bold"
            >
              -
            </button>
            <span className="w-7 text-center font-bold">{quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity((q) => q + 1)}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-600 font-bold text-white"
            >
              +
            </button>
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            disabled={soldOut}
            onClick={() => onAddToCart(quantity)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-4 font-bold text-white shadow-lg hover:bg-green-700 disabled:bg-muted disabled:text-muted-foreground"
          >
            <ShoppingBag className="h-5 w-5" />
            <span>
              {soldOut
                ? 'Sold Out'
                : `Continue to Checkout · ${food.discountedPrice * quantity} EGP`}
            </span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
