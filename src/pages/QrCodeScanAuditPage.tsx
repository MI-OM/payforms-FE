import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft as ArrowLeftIcon,
  Download as DownloadIcon,
  MonitorSmartphone as DeviceIcon,
  Clock as ScheduleIcon,
  Filter as FilterIcon,
} from 'lucide-react';
import { contactQrCodeService, type QrCodeScan } from '@/services/contactQrCodeService';
import { formatDate, formatTime } from '@/lib/formatters';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function QrCodeScanAuditPage() {
  const { id: contactId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [scanHistory, setScanHistory] = useState<QrCodeScan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<string>('all');
  const [filteredScans, setFilteredScans] = useState<QrCodeScan[]>([]);

  if (!contactId) {
    return <Alert><AlertDescription>Contact ID is required</AlertDescription></Alert>;
  }

  useEffect(() => {
    loadScanHistory();
  }, [contactId]);

  useEffect(() => {
    filterScans();
  }, [scanHistory, filterMode]);

  const loadScanHistory = async () => {
    try {
      setLoading(true);
      setError(null);
      const scans = await contactQrCodeService.getScanHistory(contactId);
      setScanHistory(scans);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scan history');
    } finally {
      setLoading(false);
    }
  };

  const filterScans = () => {
    if (filterMode === 'all') {
      setFilteredScans(scanHistory);
    } else {
      setFilteredScans(scanHistory.filter((scan) => scan.access_mode === filterMode));
    }
  };

  const handleGoBack = () => {
    navigate(-1);
  };

  const handleDownloadReport = () => {
    const csv = [
      ['Timestamp', 'Mode', 'IP Address', 'Device', 'User Agent'],
      ...filteredScans.map((scan) => [
        new Date(scan.scanned_at).toISOString(),
        scan.access_mode,
        scan.ip_address || 'N/A',
        getDeviceType(scan.user_agent ?? undefined),
        scan.user_agent || 'N/A',
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-scan-audit-${contactId}-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const getModeColor = (mode: string): string => {
    switch (mode) {
      case 'public':
        return 'bg-blue-100 text-blue-800';
      case 'authenticated':
        return 'bg-purple-100 text-purple-800';
      case 'staff':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getModeLabel = (mode: string): string => {
    const labels: Record<string, string> = {
      public: 'Public',
      authenticated: 'Authenticated',
      staff: 'Staff',
    };
    return labels[mode] || mode;
  };

  const getDeviceType = (userAgent: string | undefined): string => {
    if (!userAgent) return 'Unknown';
    if (/mobile|android|iphone/i.test(userAgent)) return 'Mobile';
    if (/tablet|ipad/i.test(userAgent)) return 'Tablet';
    return 'Desktop';
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={handleGoBack}>
          <ArrowLeftIcon className="w-4 h-4 mr-2" />
          Back
        </Button>
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Back Button */}
      <Button variant="ghost" onClick={handleGoBack}>
        <ArrowLeftIcon className="w-4 h-4 mr-2" />
        Back
      </Button>

      {/* Header */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold">
              <ScheduleIcon className="w-6 h-6" />
              QR Code Scan Audit Trail
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Track all QR code scans for contact {contactId}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleDownloadReport}
            disabled={filteredScans.length === 0}
          >
            <DownloadIcon className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </CardHeader>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-gray-600 mb-1">Total Scans</div>
            <div className="text-2xl font-bold">{scanHistory.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-gray-600 mb-1">Public Scans</div>
            <div className="text-2xl font-bold">
              {scanHistory.filter((s) => s.access_mode === 'public').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-gray-600 mb-1">Authenticated</div>
            <div className="text-2xl font-bold">
              {scanHistory.filter((s) => s.access_mode === 'authenticated').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-gray-600 mb-1">Staff Scans</div>
            <div className="text-2xl font-bold">
              {scanHistory.filter((s) => s.access_mode === 'staff').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6 flex gap-4 items-center">
          <FilterIcon className="w-4 h-4 text-gray-600" />
          <Select value={filterMode} onValueChange={setFilterMode}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filter by mode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modes</SelectItem>
              <SelectItem value="public">Public</SelectItem>
              <SelectItem value="authenticated">Authenticated</SelectItem>
              <SelectItem value="staff">Staff</SelectItem>
            </SelectContent>
          </Select>
          <div className="ml-auto text-sm text-gray-600">
            Showing {filteredScans.length} of {scanHistory.length} scans
          </div>
        </CardContent>
      </Card>

      {/* Scan History Table */}
      {filteredScans.length > 0 ? (
        <Card>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left py-3 px-4 font-semibold">Timestamp</th>
                    <th className="text-left py-3 px-4 font-semibold">Mode</th>
                    <th className="text-left py-3 px-4 font-semibold">Device</th>
                    <th className="text-left py-3 px-4 font-semibold">IP Address</th>
                    <th className="text-left py-3 px-4 font-semibold">Scanned By</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredScans.map((scan, idx) => (
                    <tr key={idx} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div>
                          <div className="font-medium">
                            {formatDate(new Date(scan.scanned_at))}
                          </div>
                          <div className="text-xs text-gray-500">
                            {formatTime(new Date(scan.scanned_at))}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge className={getModeColor(scan.access_mode)}>
                          {getModeLabel(scan.access_mode)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <DeviceIcon className="w-3 h-3" />
                          <span>{getDeviceType(scan.user_agent ?? undefined)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <code className="bg-gray-100 px-2 py-1 rounded text-xs">
                          {scan.ip_address || 'N/A'}
                        </code>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {scan.scanned_by
                          ? [scan.scanned_by.first_name, scan.scanned_by.last_name].filter(Boolean).join(' ') || scan.scanned_by.email || 'Staff'
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <ScheduleIcon className="w-12 h-12 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-600">
              {scanHistory.length === 0
                ? 'No scans recorded yet'
                : 'No scans match the selected filter'}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Information Notice */}
      <Card className="bg-gray-50">
        <CardContent className="pt-6">
          <p className="text-sm text-gray-600 font-medium mb-2">
            ℹ️ Scan Audit Information
          </p>
          <p className="text-sm text-gray-600">
            This page logs all QR code scans for security and audit purposes. Each scan includes
            the timestamp, access mode, device information, and IP address. This data is retained
            for 90 days and is used to detect suspicious activity.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default QrCodeScanAuditPage;
