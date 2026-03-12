import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, User, Loader2, CircleAlert as AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useNavigate } from 'react-router-dom';

export function LoginForm() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const getErrorMessage = (err: any): string => {
        const status = err.response?.status;
        switch (status) {
            case 401:
                return "아이디 또는 비밀번호가 일치하지 않습니다.";
            case 403:
                return "접근 권한이 없습니다.";
            case 500:
                return "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
            default:
                if (err.response?.data?.error) {
                    return err.response.data.error;
                }
                return "알 수 없는 오류가 발생했습니다. 관리자에게 문의하세요.";
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            await api.login(username, password);
            navigate('/dashboard', { replace: true });
        } catch (err: any) {
            setError(getErrorMessage(err));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="bg-zinc-900/50 border border-zinc-800 p-8 rounded-3xl backdrop-blur-xl shadow-2xl shadow-black/50">
            <h2 className="text-xl font-bold text-white mb-2">{t('login.welcome', 'Welcome Back')}</h2>
            <p className="text-zinc-500 text-sm mb-8">{t('login.enter_credentials', 'Please enter your admin credentials.')}</p>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider ml-1">{t('login.username', 'Username')}</label>
                    <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500 group-focus-within:text-chzzk transition-colors">
                            <User className="w-4 h-4" />
                        </div>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl py-3.5 pl-11 pr-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-chzzk/20 focus:border-chzzk transition-all placeholder:text-zinc-700"
                            placeholder={t('login.username_placeholder', 'Enter your username')}
                            required
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider ml-1">{t('login.password', 'Password')}</label>
                    <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500 group-focus-within:text-chzzk transition-colors">
                            <Lock className="w-4 h-4" />
                        </div>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl py-3.5 pl-11 pr-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-chzzk/20 focus:border-chzzk transition-all placeholder:text-zinc-700"
                            placeholder="••••••••"
                            required
                        />
                    </div>
                </div>

                {error && (
                    <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl animate-in slide-in-from-top-2">
                        <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
                        <p className="text-sm text-red-500 font-medium">{error}</p>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-chzzk hover:bg-chzzk/90 disabled:bg-zinc-800 disabled:text-zinc-600 text-black font-bold py-4 rounded-2xl shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2 mt-2 group"
                >
                    {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        <span>{t('login.sign_in', 'Sign In')}</span>
                    )}
                </button>
            </form>
        </div>
    );
}
