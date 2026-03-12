import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StreamerCard } from './StreamerCard';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Streamer } from '../../services/api';

interface StreamerListProps {
    streamers: Streamer[];
    onViewLogs: (s: Streamer) => void;
}

export function StreamerList({ streamers, onViewLogs }: StreamerListProps) {
    const { t } = useTranslation();
    const [offlineExpanded, setOfflineExpanded] = useState(true);

    const liveStreamers = streamers.filter(s => s.isLive);
    const offlineStreamers = streamers.filter(s => !s.isLive);

    return (
        <div className="space-y-10">
            {/* Live Section */}
            {liveStreamers.length > 0 && (
                <div>
                    <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2 border-b border-zinc-800/50 pb-3">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                        {t('streamers.live_group', 'Live')}
                        <span className="text-zinc-500 text-sm font-normal ml-1">({liveStreamers.length})</span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {liveStreamers.map((streamer) => (
                            <StreamerCard
                                key={streamer.ID}
                                streamer={streamer}
                                onViewLogs={() => onViewLogs(streamer)}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* Offline Section with Accordion */}
            {offlineStreamers.length > 0 && (
                <div>
                    <button
                        onClick={() => setOfflineExpanded(!offlineExpanded)}
                        className="w-full flex items-center justify-between text-lg font-bold text-zinc-400 mb-6 hover:text-white transition-colors border-b border-zinc-800/50 pb-3 group"
                    >
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-zinc-600" />
                            {t('streamers.offline_group', 'Offline')}
                            <span className="text-zinc-600 text-sm font-normal ml-1">({offlineStreamers.length})</span>
                        </div>
                        <div className="bg-zinc-900 group-hover:bg-zinc-800 p-1 rounded-md transition-colors">
                            {offlineExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                        </div>
                    </button>

                    {offlineExpanded && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in slide-in-from-top-4 duration-300">
                            {offlineStreamers.map((streamer) => (
                                <StreamerCard
                                    key={streamer.ID}
                                    streamer={streamer}
                                    onViewLogs={() => onViewLogs(streamer)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
