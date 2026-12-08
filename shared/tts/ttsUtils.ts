export function normalizeDocSlug(input?: string | null): string {
    if (!input) return 'doc';
    let cleanStr = String(input).trim();

    cleanStr = cleanStr.replace(/^(scripts_tts|content_narrador|content)[/\\]/i, '');
    cleanStr = cleanStr.replace(/\.[^/.]+$/, '');

    const normalized = cleanStr
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\/\\]/g, '_')
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');

    return normalized || 'doc';
}
