export function CabanaSectionSkeleton() {
  return (
    <div className="space-y-10 animate-pulse">
      {/* Featured Available Cabana Skeleton */}
      <div className="overflow-hidden rounded-3xl border border-forest/10 bg-white shadow-luxury-sm">
        <div className="grid lg:grid-cols-12">
          <div className="h-80 bg-cream-deep lg:col-span-6 lg:h-[460px]" />
          <div className="flex flex-col justify-between p-8 lg:col-span-6 lg:p-10">
            <div className="space-y-4">
              <div className="h-6 w-32 rounded-full bg-cream-deep" />
              <div className="h-10 w-3/4 rounded-lg bg-cream-deep" />
              <div className="h-4 w-5/6 rounded bg-cream-soft" />
              <div className="space-y-2 pt-2">
                <div className="h-3.5 w-full rounded bg-cream-soft" />
                <div className="h-3.5 w-full rounded bg-cream-soft" />
                <div className="h-3.5 w-2/3 rounded bg-cream-soft" />
              </div>
              <div className="flex flex-wrap gap-2 pt-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="h-8 w-28 rounded-full bg-cream-soft"
                  />
                ))}
              </div>
            </div>
            <div className="mt-8 flex items-center justify-between border-t border-forest/10 pt-6">
              <div className="h-9 w-36 rounded bg-cream-deep" />
              <div className="flex gap-3">
                <div className="h-11 w-28 rounded-full bg-cream-soft" />
                <div className="h-11 w-40 rounded-full bg-cream-deep" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Coming Soon Cabanas Grid Skeleton */}
      <div className="grid gap-6 md:grid-cols-2">
        {[1, 2].map((card) => (
          <div
            key={card}
            className="overflow-hidden rounded-3xl border border-forest/10 bg-white"
          >
            <div className="h-64 bg-cream-deep" />
            <div className="space-y-3 p-7">
              <div className="h-5 w-28 rounded-full bg-cream-soft" />
              <div className="h-8 w-2/3 rounded bg-cream-deep" />
              <div className="h-4 w-full rounded bg-cream-soft" />
              <div className="h-4 w-4/5 rounded bg-cream-soft" />
              <div className="mt-4 h-11 w-full rounded-full bg-cream-soft" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
