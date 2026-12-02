import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <span className="eyebrow-label">404</span>
      <h1 className="mt-3 font-serif text-5xl font-medium text-forest">
        Path Lost in the Canopy
      </h1>
      <p className="mt-3 max-w-md text-sm text-charcoal-muted">
        The page you are looking for doesn’t exist or may have been moved.
      </p>
      <Link to="/" className="btn-primary mt-8">
        <ArrowLeft className="h-4 w-4" />
        Return Home
      </Link>
    </div>
  );
}
