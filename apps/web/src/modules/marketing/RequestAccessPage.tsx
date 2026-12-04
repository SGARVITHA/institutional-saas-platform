import { Card } from '../../shared/components/Card';
import { RequestAccessForm } from './components/RequestAccessForm';

export function RequestAccessPage() {
  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-4 py-12">
      <div className="w-full max-w-xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-[36px] leading-11 font-semibold text-text">
            Request Institutional Access
          </h1>
          <p className="text-[14px] text-text-2">
            Share your institution details and we will follow up at the email you provide.
          </p>
        </div>

        <Card padding="lg">
          <RequestAccessForm idPrefix="ra" showBackToLogin />
        </Card>
      </div>
    </div>
  );
}
