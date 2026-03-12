import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, type Streamer } from '../../services/api';
import { Trash2, Radio, Activity, Loader2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ConfirmModal } from '../common/Modal';
import { PlatformIcon } from '../common/PlatformIcon';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}


interface StreamerCardProps {
    streamer: Streamer;
    onViewLogs: () => void;
}

type DeleteModalState =
    | { open: false }
    | { open: true; isRecording: boolean };

export function StreamerCard({ streamer, onViewLogs }: StreamerCardProps) {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const [deleteModal, setDeleteModal] = useState<DeleteModalState>({ open: false });

    const deleteMutation = useMutation({
        mutationFn: (saveRecording: boolean) => api.deleteStreamer(streamer.ID, saveRecording),
        onSuccess: () => {
            setDeleteModal({ open: false });
            queryClient.invalidateQueries({ queryKey: ['streamers'] });
        },
    });

    const toggleMutation = useMutation({
        mutationFn: (isActive: boolean) => api.toggleStreamerActive(streamer.ID, isActive),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['streamers'] });
        },
    });

    const isRecording = streamer.isRecording;
    const isActive = streamer.IsActive;

    const handleDeleteClick = () => {
        setDeleteModal({ open: true, isRecording: !!isRecording });
    };

    const handleToggle = () => {
        toggleMutation.mutate(!isActive);
    };

    return (
        <>
            <div className={cn(
                "bg-zinc-900/40 border border-zinc-800 rounded-2xl overflow-hidden hover:border-zinc-700 hover:bg-zinc-900/60 transition-all group flex flex-col relative h-[240px]",
                (!isActive && !streamer.isLive) && "opacity-50 grayscale"
            )}>
                {/* Background Thumbnail */}
                {streamer.LiveImageUrl && (
                    <div
                        className="absolute inset-0 z-0 opacity-10 group-hover:opacity-20 transition-opacity bg-cover bg-center"
                        style={{ backgroundImage: `url(${streamer.LiveImageUrl})` }}
                    />
                )}

                <div className="p-5 flex-1 flex flex-col relative z-10 min-w-0">
                    {/* Header: Avatar + Name + Controls */}
                    <div className="flex items-start gap-3">
                        {/* Avatar */}
                        <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-lg font-bold text-zinc-400 overflow-hidden shrink-0">
                            {streamer.ChannelImageUrl ? (
                                <img src={streamer.ChannelImageUrl} alt={streamer.StreamerName} className="w-full h-full object-cover" />
                            ) : (
                                streamer.StreamerName.charAt(0).toUpperCase()
                            )}
                        </div>

                        {/* Name + Platform */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                                <PlatformIcon platform={streamer.Platform} className="w-5 h-5" />
                                <h3 className="text-white font-bold leading-tight group-hover:text-chzzk transition-colors truncate">{streamer.StreamerName}</h3>
                            </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1.5 shrink-0 ml-1">
                            {/* Toggle Switch */}
                            <button
                                onClick={handleToggle}
                                disabled={toggleMutation.isPending}
                                className={cn(
                                    "relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none shrink-0",
                                    isActive ? "bg-chzzk" : "bg-zinc-700"
                                )}
                                title={isActive ? t('streamer.deactivate') : t('streamer.activate')}
                            >
                                {toggleMutation.isPending ? (
                                    <span className="absolute inset-0 flex items-center justify-center">
                                        <Loader2 className="w-2.5 h-2.5 animate-spin text-white" />
                                    </span>
                                ) : (
                                    <span className={cn(
                                        "inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform shadow-sm",
                                        isActive ? "translate-x-[18px]" : "translate-x-[3px]"
                                    )} />
                                )}
                            </button>
                            {/* Delete button */}
                            <button
                                onClick={handleDeleteClick}
                                disabled={deleteMutation.isPending}
                                className="w-7 h-7 flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-800 transition-colors shrink-0"
                                title={t('streamer.remove')}
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    {/* Center: Live Title / Description */}
                    {(isRecording || streamer.isLive) && streamer.liveTitle && (
                        <div className="flex-1 flex items-center mt-3">
                            <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">{streamer.liveTitle}</p>
                        </div>
                    )}

                    {/* Footer: Status Badge */}
                    <div className="flex items-center gap-2 mt-auto pt-2">
                        {!isActive ? (
                            streamer.isLive ? (
                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                    <Radio className="w-3 h-3 animate-pulse" />
                                    {t('streamer.live')}
                                </div>
                            ) : (
                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md bg-zinc-800/80 text-zinc-500 border border-zinc-700/50">
                                    {t('streamer.offline')}
                                </div>
                            )
                        ) : toggleMutation.isPending && !toggleMutation.variables ? (
                            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                {t('streamer.stopping')}
                            </div>
                        ) : (
                            <div className={cn(
                                "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md",
                                isRecording ? "bg-red-500/10 text-red-500 border border-red-500/20" : "bg-zinc-800/80 text-zinc-400 border border-zinc-700/50"
                            )}>
                                <Radio className={cn("w-3 h-3", isRecording && "animate-pulse")} />
                                {isRecording ? t('streamer.recording') : (streamer.isLive ? t('streamer.waiting') : t('streamer.offline'))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="border-t border-zinc-800 p-4 bg-zinc-900/80 backdrop-blur-md flex gap-2 relative z-10">
                    <button
                        onClick={onViewLogs}
                        className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-medium py-2 rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
                    >
                        <Activity className="w-4 h-4" />
                        {t('streamer.view_logs')}
                    </button>
                </div>
            </div>

            {/* Delete confirmation modal */}
            {deleteModal.open && (
                deleteModal.isRecording ? (
                    <ConfirmModal
                        title={t('streamer.remove_recording_title')}
                        message={t('streamer.remove_recording_msg', { name: streamer.StreamerName })}
                        confirmLabel={t('common.remove_without_save', '저장 없이 삭제')}
                        cancelLabel={t('common.cancel')}
                        danger
                        onConfirm={() => deleteMutation.mutate(false)}
                        onCancel={() => setDeleteModal({ open: false })}
                        extraAction={{
                            label: t('streamer.remove_save_delete'),
                            onClick: () => deleteMutation.mutate(true),
                        }}
                    />
                ) : (
                    <ConfirmModal
                        title={t('streamer.remove_title')}
                        message={t('streamer.remove_confirm_msg', { name: streamer.StreamerName })}
                        confirmLabel={t('common.remove', '삭제')}
                        cancelLabel={t('common.cancel')}
                        danger
                        onConfirm={() => deleteMutation.mutate(false)}
                        onCancel={() => setDeleteModal({ open: false })}
                    />
                )
            )}
        </>
    );
}
