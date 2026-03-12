import { useTranslation } from 'react-i18next';
import { Loader2, CircleAlert as AlertCircle, Radio } from 'lucide-react';
import type { Streamer } from '../../services/api';
// Assuming StreamerCard will be moved to components/streamers. If not yet moved, we use the original for now.
import { StreamerCard } from '../streamers/StreamerCard'; 

interface LiveStatusSummaryProps {
    liveStreamers: Streamer[];
    isLoading: boolean;
    error: any;
    onViewLogs: (s: Streamer) => void;
}

export function LiveStatusSummary({ liveStreamers, isLoading, error, onViewLogs }: LiveStatusSummaryProps) {
    const { t } = useTranslation();

    return (
        <div>
            <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                {t('dashboard.live_recordings', 'Live Recordings')}
                <span className="bg-zinc-800 text-zinc-400 text-xs px-2 py-0.5 rounded-full ml-2">{liveStreamers.length}</span>
            </h2>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 className="w-8 h-8 text-chzzk animate-spin" />
                    <p className="text-zinc-500 text-sm animate-pulse">{t('common.loading')}</p>
                </div>
            ) : error ? (
                <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-8 text-center max-w-lg mx-auto">
                    <AlertCircle className="w-6 h-6 text-red-500 mx-auto mb-4" />
                    <p className="text-red-500 font-medium">{t('log.error')}</p>
                </div>
            ) : liveStreamers.length === 0 ? (
                <div className="text-center py-20 px-6 border-2 border-dashed border-zinc-900 rounded-3xl bg-zinc-900/20">
                    <div className="bg-zinc-900/50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <Radio className="w-8 h-8 text-zinc-700" />
                    </div>
                    <h3 className="text-zinc-400 font-medium mb-1">{t('dashboard.no_live', 'No active recordings')}</h3>
                    <p className="text-zinc-600 text-sm">{t('dashboard.no_live_desc', 'There are no streams currently being recorded.')}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {liveStreamers.map((streamer) => (
                        <StreamerCard
                            key={streamer.ID}
                            streamer={streamer}
                            onViewLogs={() => onViewLogs(streamer)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
