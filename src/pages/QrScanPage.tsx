import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  QrCode as QrCodeIcon,
  Play as PlayIcon,
  Square as StopIcon,
  ScanLine as ScanIcon,
  CheckCircle2 as CheckIcon,
  AlertTriangle as AlertIcon,
  Clock as ClockIcon,
} from 'lucide-react';
import {
  contactQrCodeService,
  isAlreadyScanned,
  type QrScanSession,
  type StaffScanResponse,
} from '@/services/contactQrCodeService';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDate, formatTime } from '@/lib/formatters';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

interface ScanOutcome {
  kind: 'success' | 'already_scanned' | 'error';
  title: string;
  detail?: string;
  result?: StaffScanResponse;
}

export function QrScanPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [session, setSession] = useState<QrScanSession | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);

  const loadSession = useCallback(async () => {
    try {
      const current = await contactQrCodeService.getCurrentScanSession();
      setSession(current);
    } catch {
      // Non-fatal: the scan call will surface real errors.
    } finally {
      setSessionLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    return () => {
      scannerRef.current?.stop().catch(() => undefined);
    };
  }, []);

  const handleStartSession = async () => {
    try {
      setSessionBusy(true);
      setError(null);
      const started = await contactQrCodeService.startScanSession();
      setSession(started);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start scan session');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleEndSession = async () => {
    try {
      setSessionBusy(true);
      setError(null);
      await contactQrCodeService.endScanSession();
      setSession(null);
      await stopScanner();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end scan session');
    } finally {
      setSessionBusy(false);
    }
  };

  const extractToken = (decodedText: string): string | null => {
    // QR payloads are full URLs like https://app.payforms.com.ng/qr/<token>
    const match = decodedText.match(/\/qr\/([A-Za-z0-9_-]+)/);
    if (match) return match[1];
    // Also accept a bare token.
    const trimmed = decodedText.trim();
    return /^[A-Za-z0-9_-]{8,}$/.test(trimmed) ? trimmed : null;
  };

  const handleDecoded = async (decodedText: string) => {
    if (processingRef.current) return;
    const token = extractToken(decodedText);
    if (!token) {
      setOutcome({
        kind: 'error',
        title: 'Unrecognized QR code',
        detail: 'This QR code does not look like a Payforms payment QR.',
      });
      return;
    }
    processingRef.current = true;
    setScanBusy(true);
    try {
      const result = await contactQrCodeService.getStaffDetails(token);
      if (isAlreadyScanned(result)) {
        setOutcome({
          kind: 'already_scanned',
          title: `${result.contact_name} — already scanned`,
          detail: `First scanned at ${formatDate(new Date(result.scanned_at))} ${formatTime(new Date(result.scanned_at))}. Each QR can only be verified once per session.`,
        });
      } else {
        const outstanding = result.payments.filter((p) => p.balance_due > 0);
        setOutcome({
          kind: 'success',
          title: result.contact_name,
          detail:
            result.total_balance_due <= 0
              ? 'All payments are settled.'
              : `${outstanding.length} unpaid payment(s), ${formatCurrency(result.total_balance_due)} outstanding.`,
          result,
        });
      }
    } catch (err) {
      setOutcome({
        kind: 'error',
        title: 'Scan failed',
        detail: err instanceof Error ? err.message : 'Could not verify this QR code',
      });
    } finally {
      processingRef.current = false;
      setScanBusy(false);
    }
  };

  const startScanner = async () => {
    setError(null);
    setOutcome(null);
    const scanner = new Html5Qrcode('qr-reader');
    scannerRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          void handleDecoded(decodedText);
        },
        () => undefined,
      );
      setScanning(true);
    } catch {
      setError('Could not access the camera. Check browser permissions and try again.');
      scannerRef.current = null;
    }
  };

  const stopScanner = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try {
        await scanner.stop();
      } catch {
        // Camera may already be released.
      }
    }
    setScanning(false);
  };

  const sessionActive = !!session;

  return (
    <div className="space-y-4">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-3xl font-bold mb-2">
          <QrCodeIcon className="w-8 h-8" /> QR Verification Scan
        </h1>
        <p className="text-gray-600">
          Verify contact payment QR codes during an active scan session. Each QR can only be scanned once per session.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Session Status */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ClockIcon className="w-5 h-5" /> Scan Session
          </CardTitle>
          {sessionActive ? (
            <Badge className="bg-green-100 text-green-800">Active</Badge>
          ) : (
            <Badge variant="secondary">Inactive</Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {sessionLoading ? (
            <p className="text-sm text-gray-500">Loading session status…</p>
          ) : session ? (
            <>
              <p className="text-sm text-gray-600">
                Started {formatDate(new Date(session.starts_at))} at {formatTime(new Date(session.starts_at))}
                {session.expires_at && (
                  <> · Expires {formatDate(new Date(session.expires_at))} at {formatTime(new Date(session.expires_at))}</>
                )}
              </p>
              {isAdmin && (
                <Button variant="destructive" onClick={handleEndSession} disabled={sessionBusy}>
                  <StopIcon className="w-4 h-4 mr-2" />
                  {sessionBusy ? 'Ending…' : 'End Session'}
                </Button>
              )}
            </>
          ) : (
            <>
              <p className="text-sm text-gray-600">
                {isAdmin
                  ? 'Start a session to allow staff to verify contact QR codes. Scans are blocked until a session is active.'
                  : 'No scan session is active. Ask an administrator to start one before scanning.'}
              </p>
              {isAdmin && (
                <Button onClick={handleStartSession} disabled={sessionBusy}>
                  <PlayIcon className="w-4 h-4 mr-2" />
                  {sessionBusy ? 'Starting…' : 'Start Scan Session'}
                </Button>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Scanner */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanIcon className="w-5 h-5" /> Scanner
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!sessionActive ? (
            <p className="text-sm text-gray-500">
              Scanning is disabled until an administrator starts a scan session.
            </p>
          ) : !scanning ? (
            <Button onClick={startScanner} disabled={scanBusy}>
              <ScanIcon className="w-4 h-4 mr-2" />
              Start Camera
            </Button>
          ) : (
            <>
              <div id="qr-reader" className="w-full max-w-md mx-auto rounded-lg overflow-hidden" />
              <div className="flex gap-2">
                <Button variant="outline" onClick={stopScanner}>
                  <StopIcon className="w-4 h-4 mr-2" /> Stop Camera
                </Button>
                {scanBusy && <span className="text-sm text-gray-500 self-center">Verifying…</span>}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Result */}
      {outcome && (
        <Card
          className={
            outcome.kind === 'success'
              ? 'border-green-200 bg-green-50'
              : outcome.kind === 'already_scanned'
                ? 'border-amber-200 bg-amber-50'
                : 'border-red-200 bg-red-50'
          }
        >
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center gap-2">
              {outcome.kind === 'success' ? (
                <CheckIcon className="w-5 h-5 text-green-600" />
              ) : (
                <AlertIcon className={`w-5 h-5 ${outcome.kind === 'already_scanned' ? 'text-amber-600' : 'text-red-600'}`} />
              )}
              <p className="font-semibold">{outcome.title}</p>
            </div>
            {outcome.detail && <p className="text-sm text-gray-700">{outcome.detail}</p>}

            {outcome.result && !isAlreadyScanned(outcome.result) && outcome.result.payments.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 pr-4">Payment</th>
                      <th className="text-right py-2 pr-4">Amount</th>
                      <th className="text-right py-2 pr-4">Paid</th>
                      <th className="text-right py-2">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outcome.result.payments.map((p) => (
                      <tr key={p.id} className="border-b last:border-0">
                        <td className="py-2 pr-4">{p.form_name}</td>
                        <td className="text-right py-2 pr-4">{formatCurrency(p.amount)}</td>
                        <td className="text-right py-2 pr-4">{formatCurrency(p.amount_paid)}</td>
                        <td className="text-right py-2">{formatCurrency(p.balance_due)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default QrScanPage;
