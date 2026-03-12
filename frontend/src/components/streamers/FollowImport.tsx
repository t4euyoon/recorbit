import { useState, useMemo, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, type FollowingChannel } from '../../services/api';
import { Plus, CircleCheck as CheckCircle, Radio, Loader2, CircleAlert as AlertCircle, Search, LayoutList, LayoutGrid, User, X } from 'lucide-react';

interface FollowImportProps {
    existingChannelIds: Set<string>;
    sessionStatus?: { is_set: boolean; is_valid: boolean };
}

type ViewMode = 'list' | 'grid' | 'profile';

const VIEW_MODE_STORAGE_KEY = 'follow-import-view-mode';

export function FollowImport({ existingChannelIds, sessionStatus }: FollowImportProps) {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<ViewMode>(() => {
        try {
            const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY) as ViewMode;
            if (saved === 'list' || saved === 'grid' || saved === 'profile') return saved;
        } catch { }
        return 'list';
    });

    const handleViewModeChange = (mode: ViewMode) => {
        setViewMode(mode);
        try { localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode); } catch { }
    };

    const isLocked = !sessionStatus?.is_set || !sessionStatus?.is_valid;

    const { data: channels, isLoading, error, refetch } = useQuery<FollowingChannel[]>({
        queryKey: ['following'],
        queryFn: api.getFollowing,
        enabled: false,
        retry: false,
    });

    useEffect(() => {
        if (!isLocked) {
            refetch();
        }
    }, [isLocked, refetch]);

    const filteredChannels = useMemo(() => {
        if (!channels) return [];
        return channels.filter(ch =>
            ch.channelName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            ch.channelId.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [channels, searchQuery]);

    const addMutation = useMutation({
        mutationFn: (ch: FollowingChannel) =>
            api.addStreamer(ch.channelId, ch.channelName),
        onSuccess: (_, ch) => {
            setAddedIds(prev => new Set([...prev, ch.channelId]));
            queryClient.invalidateQueries({ queryKey: ['streamers'] });
        },
    });

    const isAdded = (channelId: string) =>
        existingChannelIds.has(channelId) || addedIds.has(channelId);

    return (
        <div className="font-sans">

            {isLocked ? (
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                        <X className="w-5 h-5 text-zinc-500" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-zinc-300 mb-1">{t('dashboard.feature_locked')}</p>
                        <p className="text-xs text-zinc-500 max-w-[250px] mx-auto leading-relaxed">
                            {t('dashboard.login_required_desc')}
                        </p>
                    </div>
                </div>
            ) : (
                <div className="flex flex-col gap-4">
                    {channels && channels.length > 0 && (
                        <div className="flex flex-col sm:flex-row gap-3">
                            <div className="relative flex-1">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    placeholder={t('common.search_placeholder')}
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-9 py-1.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500/50 transition-colors"
                                />
                                {searchQuery && (
                                    <button
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-300"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                            <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800 shrink-0">
                                {(['list', 'grid', 'profile'] as const).map(mode => (
                                    <button
                                        key={mode}
                                        onClick={() => handleViewModeChange(mode)}
                                        className={`p-1 rounded-md transition-all ${viewMode === mode ? 'bg-zinc-800 text-purple-400 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
                                        title={t(`common.${mode}`)}
                                    >
                                        {mode === 'list' && <LayoutList className="w-4 h-4" />}
                                        {mode === 'grid' && <LayoutGrid className="w-4 h-4" />}
                                        {mode === 'profile' && <User className="w-4 h-4" />}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm text-red-400">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{(error as Error).message}</span>
                        </div>
                    )}

                    {isLoading && (
                        <div className="text-center text-zinc-500 text-sm py-4">{t('common.loading')}</div>
                    )}

                    {channels && filteredChannels.length === 0 && (
                        <div className="text-center text-zinc-500 text-sm py-8 border border-dashed border-zinc-800 rounded-xl">
                            {searchQuery ? t('common.no_results') : t('common.no_streamers')}
                        </div>
                    )}

                    {channels && filteredChannels.length > 0 && (
                        <div className={`overflow-y-auto pr-1 ${viewMode === 'profile' ? 'max-h-80' : 'max-h-72'}`}>
                            <div className={
                                viewMode === 'grid' ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2" :
                                    viewMode === 'profile' ? "flex flex-wrap gap-2 justify-center" :
                                        "space-y-1.5"
                            }>
                                {filteredChannels.map(ch => {
                                    const added = isAdded(ch.channelId);
                                    const pending = addMutation.isPending && addMutation.variables?.channelId === ch.channelId;

                                    if (viewMode === 'profile') {
                                        return (
                                            <button
                                                key={ch.channelId}
                                                onClick={() => !added && addMutation.mutate(ch)}
                                                disabled={added || pending}
                                                className={`group relative w-12 h-12 rounded-xl overflow-hidden transition-all ${added ? 'opacity-40 grayscale pointer-events-none' : 'hover:scale-105 active:scale-95'}`}
                                                title={ch.channelName}
                                            >
                                                {ch.channelImageUrl ? (
                                                    <img src={ch.channelImageUrl} alt={ch.channelName} className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full bg-zinc-800 flex items-center justify-center text-zinc-400 font-bold text-sm">
                                                        {ch.channelName.charAt(0)}
                                                    </div>
                                                )}
                                                {ch.openLive && (
                                                    <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-red-500 border-2 border-zinc-950 rounded-full" />
                                                )}
                                                {pending && (
                                                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                                        <Loader2 className="w-4 h-4 text-white animate-spin" />
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    }

                                    return (
                                        <div
                                            key={ch.channelId}
                                            className={`flex items-center gap-3 p-2.5 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 transition-colors ${viewMode === 'grid' ? 'flex-col text-center p-4' : ''}`}
                                        >
                                            <div className={`${viewMode === 'grid' ? 'w-16 h-16' : 'w-9 h-9'} rounded-lg bg-zinc-700 overflow-hidden shrink-0`}>
                                                {ch.channelImageUrl ? (
                                                    <img src={ch.channelImageUrl} alt={ch.channelName} className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-zinc-400 font-bold text-sm">
                                                        {ch.channelName.charAt(0)}
                                                    </div>
                                                )}
                                            </div>

                                            <div className={`flex-1 min-w-0 ${viewMode === 'grid' ? 'w-full' : ''}`}>
                                                <div className={`flex items-center gap-1.5 ${viewMode === 'grid' ? 'justify-center flex-col' : ''}`}>
                                                    <span className="text-sm font-medium text-white truncate w-full">{ch.channelName}</span>
                                                    {ch.openLive && (
                                                        <span className="flex items-center gap-1 text-[10px] font-semibold text-red-500 bg-red-500/10 px-1.5 py-0.5 rounded-full shrink-0">
                                                            <Radio className="w-2.5 h-2.5 animate-pulse" />
                                                            {t('streamer.live')}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => !added && addMutation.mutate(ch)}
                                                disabled={added || pending}
                                                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${viewMode === 'grid' ? 'w-full justify-center mt-2' : ''} ${added
                                                    ? 'bg-green-500/10 text-green-400 border border-green-500/20 cursor-default'
                                                    : 'bg-zinc-700 hover:bg-zinc-600 text-white'
                                                    }`}
                                            >
                                                {pending ? (
                                                    <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : added ? (
                                                    <><CheckCircle className="w-3 h-3" /> {t('common.added')}</>
                                                ) : (
                                                    <><Plus className="w-3 h-3" /> {t('common.add')}</>
                                                )}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
