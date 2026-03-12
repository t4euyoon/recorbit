import { GuideModal } from '../common/GuideModal';

interface ProviderGuideModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    content: string;
}

export function ProviderGuideModal({ isOpen, onClose, title, content }: ProviderGuideModalProps) {
    return (
        <GuideModal
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            markdownContent={content}
        />
    );
}
