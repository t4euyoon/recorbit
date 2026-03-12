import { useState } from 'react';

interface PlatformIconProps {
    platform: string;
    className?: string;
}

/**
 * Renders a platform icon from public/assets/platforms/[platform].png.
 * Shows a skeleton placeholder while loading, falls back to text on error.
 */
export function PlatformIcon({ platform, className = 'w-5 h-5' }: PlatformIconProps) {
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState(false);

    if (error) {
        return (
            <span className={`${className} rounded-md bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-zinc-400 uppercase shrink-0`}>
                {platform.charAt(0)}
            </span>
        );
    }

    return (
        <span className={`${className} rounded-md shadow-sm overflow-hidden shrink-0 relative`}>
            {!loaded && (
                <span className="absolute inset-0 bg-zinc-800 animate-pulse rounded-md" />
            )}
            <img
                src={`/assets/platforms/${platform}.png`}
                alt={platform}
                className={`w-full h-full object-contain ${loaded ? 'opacity-100' : 'opacity-0'} transition-opacity`}
                onLoad={() => setLoaded(true)}
                onError={() => setError(true)}
            />
        </span>
    );
}
