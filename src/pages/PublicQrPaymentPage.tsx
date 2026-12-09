import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Building2 as SchoolIcon,
  CheckCircle2 as CheckIcon,
  AlertTriangle as AlertIcon,
} from 'lucide-react';
import {
  contactQrCodeService,
  type PublicPaymentSummary,
} from '@/services/contactQrCodeService';
import { formatCurrency } from '@/lib/formatters';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';

function ProgressBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
      <div
        className="h-full rounded-full bg-blue-600 transition-all"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function PublicQrPaymentPage() {
  const { token } = useParams<{ token: string }>();

  const [summary, setSummary] = useState<PublicPaymentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    loadPaymentSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const loadPaymentSummary = async () => {
    try {
      setLoading(true);
      setError(null);
      // The backend records the scan as part of this request.
      const data = await contactQrCodeService.getPublicSummary(token!);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payment information');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto mt-8 px-4">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="max-w-md mx-auto mt-8 px-4">
        <Alert>
          <AlertDescription>No payment information available</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { payment_summary: ps } = summary;
  const paidRatio =
    ps.total_payments > 0 ? Math.round((ps.paid / ps.total_payments) * 100) : 0;
  const isSettled = summary.total_balance_due <= 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 py-8">
      <div className="max-w-md mx-auto space-y-4 px-4">
        {/* Header */}
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6 text-center">
            <SchoolIcon className="w-10 h-10 text-blue-600 mx-auto mb-3" />
            <h1 className="text-2xl font-bold mb-1">{summary.contact_name}</h1>
            {summary.student_id && (
              <p className="text-sm text-gray-500">ID: {summary.student_id}</p>
            )}
          </CardContent>
        </Card>

        {/* Balance Status */}
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6 space-y-4">
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-1">Balance Due</p>
              <p
                className={`text-4xl font-bold ${
                  isSettled ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {formatCurrency(summary.total_balance_due)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-xs text-gray-600 mb-1">Payments</p>
                <p className="text-lg font-semibold">{ps.total_payments}</p>
              </div>
              <div>
                <p className="text-xs text-gray-600 mb-1">Paid</p>
                <p className="text-lg font-semibold text-green-600">{ps.paid}</p>
              </div>
              <div>
                <p className="text-xs text-gray-600 mb-1">Pending</p>
                <p className="text-lg font-semibold text-amber-600">
                  {ps.pending + ps.partial}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Payments Completed</span>
                <span className="text-gray-600">{paidRatio}%</span>
              </div>
              <ProgressBar value={paidRatio} />
            </div>
          </CardContent>
        </Card>

        {/* Payment Status */}
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center gap-2">
              {isSettled ? (
                <CheckIcon className="w-5 h-5 text-green-600" />
              ) : (
                <AlertIcon className="w-5 h-5 text-amber-600" />
              )}
              <p className="text-sm">
                {isSettled
                  ? 'All payments are current'
                  : `${formatCurrency(summary.total_balance_due)} outstanding`}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Information Notice */}
        <Card className="border-0 bg-blue-50">
          <CardContent className="pt-6">
            <p className="text-xs text-gray-700">
              This is a summary view. For detailed payment history and payment
              options, please log in with the contact credentials or contact the
              organization administration.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default PublicQrPaymentPage;
