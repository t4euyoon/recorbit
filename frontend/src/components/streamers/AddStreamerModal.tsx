import { useState, useMemo, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, type Streamer, type ProviderMeta } from '../../services/api';
import { Plus, Loader2, X, UserPlus, Users } from 'lucide-react';
import { PlatformRadioGroup } from '../common/PlatformRadioGroup';
import { FollowImport } from './FollowImport';

interface AddStreamerModalProps {
    streamers: Streamer[];
}

export function AddStreamerModal({ streamers }: AddStreamerModalProps) {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language.split('-')[0] || 'en';
    const [isOpen, setIsOpen] = useState(false);
    const [channelId, setChannelId] = useState('');
    const [streamerName, setStreamerName] = useState('');
    const [platform, setPlatform] = useState('chzzk');
    const [activeTab, setActiveTab] = useState<'direct' | 'import'>('direct');
    const queryClient = useQueryClient();

    const { data: providers } = useQuery<ProviderMeta[]>({
        queryKey: ['providers'],
        queryFn: api.getProviders,
        staleTime: 1000 * 60 * 10,
    });

    const { data: sessionStatus } = useQuery({
        queryKey: ['sessionStatus'],
        queryFn: api.checkSession,
    });

    const addMutation = useMutation({
        mutationFn: () => api.addStreamer(channelId, streamerName || 'Unknown', platform),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['streamers'] });
            setIsOpen(false);
            setChannelId('');
            setStreamerName('');
            setPlatform('chzzk');
        },
    });

    const existingChannelIds = useMemo(() => new Set(streamers.map(s => s.ChannelID)), [streamers]);

    const isImportAvailable = platform === 'chzzk' && sessionStatus?.is_set && sessionStatus?.is_valid;

    // 모달이 열릴 때 또는 플랫폼/세션 상태가 변경될 때 기본 탭 설정
    useEffect(() => {
        if (!isOpen) return;
        if (isImportAvailable) {
            setActiveTab('import');
        } else {
            setActiveTab('direct');
        }
    }, [isOpen, isImportAvailable]);

    // 선택된 플랫폼의 placeholder를 동적으로 조회
    const selectedProvider = providers?.find(p => p.id === platform);
    const inputPlaceholder = selectedProvider?.input_placeholder?.[currentLang] || selectedProvider?.input_placeholder?.['en'] || t('dashboard.channel_id_placeholder');

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="bg-chzzk hover:bg-chzzk-dark text-black font-semibold px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors shadow-lg shadow-chzzk/20"
            >
                <Plus className="w-4 h-4" />
                {t('dashboard.add_streamer')}
            </button>
        );
    }

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-6 py-5 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
                    <h2 className="text-lg font-bold text-white">{t('dashboard.add_streamer_title')}</h2>
                    <button onClick={() => setIsOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-0 max-h-[80vh] overflow-y-auto font-sans">
                    {/* Platform Selection (Topmost) */}
                    <div className="px-6 py-6 bg-zinc-950/40 border-b border-zinc-800/80">
                        <PlatformRadioGroup
                            selectedPlatform={platform}
                            onChange={setPlatform}
                        />
                    </div>

                    {/* Tabs Navigation */}
                    <div className="flex border-b border-zinc-800 bg-zinc-900/30 sticky top-0 z-10 backdrop-blur-md">
                        <button
                            onClick={() => setActiveTab('import')}
                            disabled={!isImportAvailable}
                            className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition-all relative ${activeTab === 'import' ? 'text-chzzk' : 'text-zinc-500 hover:text-zinc-300 disabled:opacity-30 disabled:hover:text-zinc-500'}`}
                        >
                            <Users className="w-4 h-4" />
                            {t('dashboard.import_follow')}
                            {activeTab === 'import' && (
                                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-chzzk shadow-[0_0_8px_rgba(0,255,163,0.5)]" />
                            )}
                        </button>
                        <button
                            onClick={() => setActiveTab('direct')}
                            className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition-all relative ${activeTab === 'direct' ? 'text-chzzk' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            <UserPlus className="w-4 h-4" />
                            {t('dashboard.direct_add')}
                            {activeTab === 'direct' && (
                                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-chzzk shadow-[0_0_8px_rgba(0,255,163,0.5)]" />
                            )}
                        </button>
                    </div>

                    <div className="p-6">
                        {activeTab === 'direct' ? (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">{t('dashboard.channel_id')}</label>
                                        <input
                                            autoFocus
                                            className="w-full bg-zinc-900/50 border border-zinc-800 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-chzzk/30 focus:border-chzzk transition-all text-sm font-mono placeholder:font-sans hover:border-zinc-700 backdrop-blur-sm shadow-inner placeholder-zinc-600"
                                            placeholder={inputPlaceholder}
                                            value={channelId}
                                            onChange={(e) => setChannelId(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">{t('dashboard.nickname')}</label>
                                        <input
                                            className="w-full bg-zinc-900/50 border border-zinc-800 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-chzzk/30 focus:border-chzzk transition-all text-sm hover:border-zinc-700 backdrop-blur-sm shadow-inner placeholder-zinc-600"
                                            placeholder={t('dashboard.nickname_placeholder')}
                                            value={streamerName}
                                            onChange={(e) => setStreamerName(e.target.value)}
                                        />
                                    </div>
                                    <button
                                        onClick={() => addMutation.mutate()}
                                        disabled={!channelId || addMutation.isPending}
                                        className={`w-full bg-chzzk hover:bg-chzzk/90 disabled:bg-zinc-800 disabled:text-zinc-600 text-black font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] group mt-2 ${(!channelId || addMutation.isPending) ? 'shadow-none' : 'shadow-lg shadow-chzzk/20'}`}
                                    >
                                        {addMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />}
                                        {t('dashboard.add_streamer')}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <FollowImport
                                existingChannelIds={existingChannelIds}
                                sessionStatus={sessionStatus}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
