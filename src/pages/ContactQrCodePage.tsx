import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Download as DownloadIcon,
  RefreshCw as RefreshIcon,
  History as HistoryIcon,
  QrCode as QrCodeIcon,
} from 'lucide-react';
import {
  contactQrCodeService,
  type QrCodeDisplayData,
} from '@/services/contactQrCodeService';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

export function ContactQrCodePage() {
  const { id: contactId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qrRef = useRef<HTMLDivElement>(null);

  const [qrData, setQrData] = useState<QrCodeDisplayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRegenerateDialog, setShowRegenerateDialog] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!contactId) {
    return <Alert><AlertDescription>Contact ID is required</AlertDescription></Alert>;
  }

  useEffect(() => {
    loadQrCode();
  }, [contactId]);

  const loadQrCode = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await contactQrCodeService.getQrCodeDetails(contactId);
      setQrData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load QR code');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateQrCode = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await contactQrCodeService.getOrCreateQrCode(contactId);
      setQrData(data);
      setSuccessMessage('QR code generated successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadQrCode = () => {
    try {
      const svg = qrRef.current?.querySelector('svg');
      if (!svg) {
        setError('QR code is not ready to download');
        return;
      }
      const svgData = new XMLSerializer().serializeToString(svg);
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setError('Failed to prepare QR code image');
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `qr-code-${contactId}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      };
      img.onerror = () => setError('Failed to render QR code image');
      img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download QR code');
    }
  };

  const handleRegenerateQrCode = async () => {
    try {
      setRegenerating(true);
      setError(null);
      const result = await contactQrCodeService.regenerateQrCode(contactId);
      const refreshed = await contactQrCodeService.getQrCodeDetails(contactId);
      setQrData({ ...refreshed, qr_code: result.qr_code, qr_url: result.qr_url });
      setShowRegenerateDialog(false);
      setSuccessMessage('QR code regenerated successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate QR code');
    } finally {
      setRegenerating(false);
    }
  };

  const handleViewScanHistory = () => {
    navigate(`/contacts/${contactId}/qr/scans`);
  };

  const getQrUrl = (): string => {
    if (!qrData) return '';
    return `${window.location.origin}/qr/${qrData.qr_code.qr_token}`;
  };

  if (loading && !qrData) {
    return (
      <div className="flex justify-center items-center min-h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-3xl font-bold mb-2">
          <QrCodeIcon className="w-8 h-8" /> QR Code Payment
        </h1>
        <p className="text-gray-600">
          Generate and manage QR codes for contact payment scanning
        </p>
      </div>

      {/* Messages */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {successMessage && (
        <Alert>
          <AlertDescription className="text-green-700">{successMessage}</AlertDescription>
        </Alert>
      )}

      {/* QR Code Section */}
      {qrData ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* QR Code Display */}
          <Card>
            <CardHeader>
              <CardTitle>Your Payment QR Code</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                ref={qrRef}
                className="flex justify-center p-4 bg-gray-100 rounded-lg"
              >
                <QRCodeSVG
                  value={getQrUrl()}
                  size={256}
                  level="H"
                  includeMargin={true}
                />
              </div>
              <p className="text-sm text-gray-500 text-center break-all">
                {getQrUrl()}
              </p>
            </CardContent>
          </Card>

          {/* QR Code Info */}
          <Card>
            <CardHeader>
              <CardTitle>QR Code Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-gray-600 mb-1">Status</p>
                <Badge variant={qrData.qr_code.is_active ? 'default' : 'secondary'}>
                  {qrData.qr_code.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>

              <div>
                <p className="text-sm text-gray-600 mb-1">Created</p>
                <p className="text-sm">
                  {new Date(qrData.qr_code.created_at).toLocaleDateString()}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-600 mb-1">Last Used</p>
                <p className="text-sm">
                  {qrData.last_scan?.scanned_at
                    ? new Date(qrData.last_scan.scanned_at).toLocaleString()
                    : 'Never'}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-600 mb-1">Scan Count</p>
                <p className="text-sm">{qrData.scan_count_last_30_days} scans (last 30 days)</p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 pt-2">
                <Button
                  onClick={handleDownloadQrCode}
                  variant="default"
                  className="w-full"
                >
                  <DownloadIcon className="w-4 h-4 mr-2" />
                  Download QR Code
                </Button>
                <Button
                  onClick={handleViewScanHistory}
                  variant="outline"
                  className="w-full"
                >
                  <HistoryIcon className="w-4 h-4 mr-2" />
                  View Scan History
                </Button>
                <Button
                  onClick={() => setShowRegenerateDialog(true)}
                  variant="outline"
                  className="w-full text-orange-600 border-orange-600 hover:bg-orange-50"
                >
                  <RefreshIcon className="w-4 h-4 mr-2" />
                  Regenerate QR Code
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Access Modes */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Access Modes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 mb-4">
                This QR code can be scanned in different contexts:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                  <p className="font-semibold text-sm mb-1">📱 Public Mode</p>
                  <p className="text-xs text-gray-600">
                    View basic payment summary without authentication
                  </p>
                </div>
                <div className="p-4 bg-purple-50 rounded-lg border border-purple-100">
                  <p className="font-semibold text-sm mb-1">🔐 Authenticated Mode</p>
                  <p className="text-xs text-gray-600">
                    View detailed payment information after contact login
                  </p>
                </div>
                <div className="p-4 bg-green-50 rounded-lg border border-green-100">
                  <p className="font-semibold text-sm mb-1">👨‍💼 Staff Mode</p>
                  <p className="text-xs text-gray-600">
                    View comprehensive payment details with staff authentication
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600 mb-4">
              No QR code generated yet
            </p>
            <Button
              onClick={handleGenerateQrCode}
              disabled={loading}
              size="lg"
            >
              <QrCodeIcon className="w-5 h-5 mr-2" />
              {loading ? 'Generating...' : 'Generate QR Code'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Regenerate Confirmation Dialog */}
      {showRegenerateDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Regenerate QR Code?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm">
                This will create a new QR code token. The old QR code will no longer work. This action is permanent.
              </p>
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setShowRegenerateDialog(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleRegenerateQrCode}
                  disabled={regenerating}
                >
                  {regenerating ? 'Regenerating...' : 'Regenerate'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export default ContactQrCodePage;
