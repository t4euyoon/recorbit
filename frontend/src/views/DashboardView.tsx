import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, type Streamer } from '../services/api';
import { MetricsChart } from '../components/common/MetricsChart';
import { LiveStatusSummary } from '../components/dashboard/LiveStatusSummary';
import { SystemMetricsCard } from '../components/dashboard/SystemMetricsCard';

interface DashboardViewProps {
    onViewLogs: (s: Streamer) => void;
}

export function DashboardView({ onViewLogs }: DashboardViewProps) {
    const { t } = useTranslation();

    const { data: streamers, isLoading, error } = useQuery<Streamer[]>({
        queryKey: ['streamers'],
        queryFn: api.getStreamers,
    });

    const liveStreamers = streamers?.filter(s => s.isRecording) || [];

    return (
        <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div>
                <h1 className="text-2xl font-bold text-white mb-1">{t('dashboard.overview', 'Overview')}</h1>
                <p className="text-zinc-400 text-sm">{t('dashboard.overview_desc', 'Monitor your system health and active recordings.')}</p>
            </div>

            <SystemMetricsCard>
                <MetricsChart />
            </SystemMetricsCard>

            <LiveStatusSummary
                liveStreamers={liveStreamers}
                isLoading={isLoading}
                error={error}
                onViewLogs={onViewLogs}
            />
        </div>
    );
}
