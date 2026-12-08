export interface SectionText {
    id: number;
    title: string;
    text: string;
    level?: number;
    mediaAnchor?: string;
    sceneAnchor?: string;
}

export function sanitizeLatexInTitle(title: string): string {
    if (!title) return '';
    return title
        .replace(/\$([^$]+)\$/g, '$1')
        .replace(/\\mathcal\{([^}]+)\}/g, '$1')
        .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
        .replace(/\\times/g, '×')
        .replace(/\\le/g, '≤')
        .replace(/\\ge/g, '≥')
        .replace(/\\neq/g, '≠')
        .replace(/\\approx/g, '≈')
        .replace(/\\pm/g, '±')
        .replace(/\\/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function cleanSectionTitle(title: string): string {
    let clean = sanitizeLatexInTitle(title || '');
    clean = clean.replace(/^[-—]+\s*/, '');
    clean = clean.replace(/^(\d+[\.\)]\s*)+/, '');
    return clean.trim();
}

export function formatSectionTitleForSelect(sec: SectionText, allSections: SectionText[] = []): string {
    const cleanTitle = cleanSectionTitle(sec.title || '');

    let minLevel = 2;
    if (allSections && allSections.length > 0) {
        const levels = allSections.map(s => s.level || 2).filter(l => l > 0);
        if (levels.length > 0) {
            minLevel = Math.min(...levels);
        }
    }

    const offset = minLevel > 2 ? minLevel - 2 : 0;
    const effectiveLevel = (sec.level || 2) - offset;

    if (effectiveLevel === 3) {
        return `--- ${cleanTitle}`;
    } else if (effectiveLevel >= 4) {
        return `---- ${cleanTitle}`;
    }

    return cleanTitle;
}

export function normalizeTitle(title: string): string {
    return title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '')
        .trim();
}

export function parseTtsSections(rawText: string, cleanMd: boolean = false): SectionText[] {
    if (!rawText) return [];

    let textToParse = rawText;
    if (cleanMd) {
        textToParse = rawText
            .replace(/\$\$/g, '')
            .replace(/\$/g, '')
            .replace(/```[\s\S]*?```/g, '')
            .replace(/`([^`]+)`/g, '$1')
            .replace(/^> \[!.*?\]/gm, '')
            .replace(/<!--[\s\S]*?-->/g, '');
    }

    const lines = textToParse.split('\n');
    const result: SectionText[] = [];
    let currentTitle = 'Introducción';
    let currentLevel = 2;
    let currentAnchor: string | undefined = undefined;
    let pendingAnchor: string | undefined = undefined;
    let currentLines: string[] = [];
    let sectionId = 0;
    let inCodeBlock = false;

    const saveCurrentSection = () => {
        const fullText = currentLines.join('\n').trim();
        if (fullText.length > 0) {
            result.push({
                id: sectionId++,
                title: currentTitle,
                text: fullText,
                level: currentLevel,
                mediaAnchor: currentAnchor,
                sceneAnchor: currentAnchor
            });
        }
    };

    for (const line of lines) {
        if (line.trim().startsWith('```')) {
            inCodeBlock = !inCodeBlock;
        }

        const headingMatch = !inCodeBlock && line.match(/^(#{1,6})\s+(.*)/);
        const boldTitleMatch = !inCodeBlock && line.match(/^\s*\*\*(.+?)\*\*\s*$/);
        const anchorMatch = !inCodeBlock && line.match(/^\s*<!--\s*(?:MEDIA|SCENE|HYPERFRAME):([\w-]+)\s*-->/i);
        const parteMatch = !inCodeBlock && line.match(/^\s*(Parte\s+(?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\d+)[^:\n]*:?.*)/i);
        const puntoMatch = !inCodeBlock && line.match(/^\s*(Punto\s+(?:cero\s+\w+|\w+|\d+)[^:\n]*:?.*)/i);
        const momentoMatch = !inCodeBlock && line.match(/^\s*(Momento de reflexión y repaso.*)/i);

        if (anchorMatch) {
            pendingAnchor = anchorMatch[1];
            continue;
        }

        if (headingMatch || boldTitleMatch || parteMatch || puntoMatch || momentoMatch) {
            saveCurrentSection();
            if (headingMatch) {
                currentTitle = headingMatch[2].replace(/[_*`[\]]/g, '').trim();
                currentLevel = headingMatch[1].length;
                currentLines = [currentTitle + '.'];
            } else if (boldTitleMatch) {
                currentTitle = boldTitleMatch[1].replace(/[_*`[\]]/g, '').trim();
                currentLevel = 4;
                currentLines = [currentTitle + '.'];
            } else if (parteMatch) {
                const raw = parteMatch[1].trim();
                const colIdx = raw.indexOf(':');
                currentTitle = colIdx !== -1 ? raw.slice(0, colIdx + 1) + ' ' + raw.slice(colIdx + 1).trim().slice(0, 60) : raw.slice(0, 60);
                currentLevel = 2;
                currentLines = [line];
            } else if (puntoMatch) {
                const raw = puntoMatch[1].trim();
                const colIdx = raw.indexOf(':');
                currentTitle = colIdx !== -1 ? raw.slice(0, colIdx + 1) + ' ' + raw.slice(colIdx + 1).trim().slice(0, 60) : raw.slice(0, 60);
                currentLevel = 3;
                currentLines = [line];
            } else if (momentoMatch) {
                currentTitle = 'Momento de reflexión y repaso';
                currentLevel = 2;
                currentLines = [line];
            }
            currentAnchor = pendingAnchor;
            pendingAnchor = undefined;
        } else {
            currentLines.push(line);
        }
    }

    saveCurrentSection();

    if (result.length === 0 && rawText.trim().length > 0) {
        result.push({
            id: 0,
            title: 'Documento Completo',
            text: rawText.trim(),
            level: 1,
            mediaAnchor: pendingAnchor,
            sceneAnchor: pendingAnchor
        });
    }

    return result;
}
