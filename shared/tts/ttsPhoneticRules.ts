import { sanitizeTtsText } from './tts';
import { parseTtsSections, cleanSectionTitle } from './ttsSectionParser';
import type { SectionText } from './ttsSectionParser';

export interface NarratorStep {
    id: string;
    index: number;
    indexLabel: string;
    title: string;
    level: number;
    mediaAnchor?: string;
    sceneAnchor?: string;
    phoneticText: string;
    rawText: string;
}

const NUMBER_WORDS_0_TO_49 = [
    'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
    'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
    'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve',
    'treinta', 'treinta y uno', 'treinta y dos', 'treinta y tres', 'treinta y cuatro', 'treinta y cinco', 'treinta y seis', 'treinta y siete', 'treinta y ocho', 'treinta y nueve',
    'cuarenta', 'cuarenta y uno', 'cuarenta y dos', 'cuarenta y tres', 'cuarenta y cuatro', 'cuarenta y cinco', 'cuarenta y seis', 'cuarenta y siete', 'cuarenta y ocho', 'cuarenta y nueve'
];

export function formatPointSpokenNumber(n: number): string {
    if (n >= 1 && n <= 9) return `cero ${NUMBER_WORDS_0_TO_49[n]}`;
    if (n >= 10 && n < NUMBER_WORDS_0_TO_49.length) return NUMBER_WORDS_0_TO_49[n];
    return String(n);
}

export function enforceBreathableCadence(text: string): string {
    return (text || '')
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/,\s*,+/g, ',')
        .replace(/\.\s*\.+/g, '.')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Sanitizador y fonetizador unificado para MOTION GRAPHY + reglas estrictas de CONSULTOR.
 */
export function sanitizeAndPhoneticizeTts(input: string): string {
    if (!input) return '';
    let s = input;

    s = s.replace(/```[\s\S]*?```/g, ' ');
    s = s.replace(/<!--[\s\S]*?-->/g, ' ');
    s = s.replace(/<[^>]+>/g, ' ');
    s = s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}◆▪▸▾✓✕]/gu, ' ');

    // Comandos y terminos tecnicos + motion graphics
    s = s.replace(/\bgpedit\.msc\b/gi, 'ge pe édit punto eme ese ce');
    s = s.replace(/\bgpmc\.msc\b/gi, 'ge pe eme ce punto eme ese ce');
    s = s.replace(/\bgpupdate\s*\/force\b/gi, 'ge pe apdéit barra force');
    s = s.replace(/\bInvoke-GPUpdate\b/gi, 'invóuk ge pe apdéit');
    s = s.replace(/\bgpresult\s*\/r\b/gi, 'ge pe risált barra erre');
    s = s.replace(/\bntds\.dit\b/gi, 'ene te de ese punto dit');
    s = s.replace(/\bgpt\.ini\b/gi, 'ge pe te punto ini');
    s = s.replace(/\bregistry\.pol\b/gi, 'réyistri punto pol');
    s = s.replace(/\bSYSVOL\b/gi, 'sis vol');
    s = s.replace(/\bHyper-V\b/gi, 'háiper vi');
    s = s.replace(/\bBitLocker\b/gi, 'bit lóker');
    s = s.replace(/\bPowerShell\b/gi, 'páuer chel');
    s = s.replace(/\b802\.1Q\b/gi, 'ochocientos dos punto uno cu');
    s = s.replace(/\b802\.1X\b/gi, 'ochocientos dos punto uno equis');
    s = s.replace(/\bM\.2\b/gi, 'eme punto dos');
    s = s.replace(/\bU\.2\b/gi, 'u punto dos');
    s = s.replace(/\.mp4\b/gi, ' punto eme pe cuatro');
    s = s.replace(/\.wav\b/gi, ' punto guav');
    s = s.replace(/\.mp3\b/gi, ' punto eme pe tres');
    s = s.replace(/\.tts\b/gi, ' punto te te ese');
    s = s.replace(/\.html\b/gi, ' punto hache te eme ele');
    s = s.replace(/\.css\b/gi, ' punto ce ese ese');
    s = s.replace(/\.svg\b/gi, ' punto ese ve ge');
    s = s.replace(/\.json\b/gi, ' punto jeison');

    // Operadores, IPs, binarios
    s = s.replace(/==/g, ' es idéntico a ');
    s = s.replace(/!=/g, ' es diferente de ');
    s = s.replace(/──►|──▶|->|→/g, ', hacia ');
    s = s.replace(/⟷|↔/g, ' con ');
    s = s.replace(/\s*—\s*/g, ': ');
    s = s.replace(/:\s*\(/g, ', ');
    s = s.replace(/\s*\(\s*/g, ', ');
    s = s.replace(/\s*\)\s*/g, ', ');
    s = s.replace(/\s*≤\s*/g, ' es menor o igual que ');
    s = s.replace(/\s*≥\s*/g, ' es mayor o igual que ');
    s = s.replace(/\s*<\s*/g, ' es menor que ');
    s = s.replace(/\s*>\s*/g, ' es mayor que ');
    s = s.replace(/\s*=\s*/g, ' equivale a ');
    s = s.replace(/\s*\+\s*/g, ' más ');
    s = s.replace(/\s*×\s*/g, ' por ');

    s = s.replace(/\b([01]{8}(?:\.[01]{8}){1,3})\b/g, (_m, seq: string) => {
        const parts = seq.split('.').map(oct => {
            if (oct === '11111111') return 'ocho unos';
            if (oct === '00000000') return 'ocho ceros';
            return `binario ${oct.split('').join(' ')}`;
        });
        return parts.join(', punto ');
    });

    s = s.replace(/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})/g, '$1 punto $2 punto $3 punto $4');
    s = s.replace(/\/(\d{1,2})\b/g, ' barra $1');
    s = s.replace(/\\\\/g, ' doble barra ');
    s = s.replace(/\\/g, ' barra ');

    s = sanitizeTtsText(s);

    const acronymMap: [RegExp, string][] = [
        [/\bHTML\b/g, 'hache te eme ele'],
        [/\bCSS\b/g, 'ce ese ese'],
        [/\bSVG\b/g, 'ese ve ge'],
        [/\bFPS\b/g, 'efe pe ese'],
        [/\bGPU\b/g, 'ge pe u'],
        [/\bRGBA\b/g, 'erre ge be a'],
        [/\bRGB\b/g, 'erre ge be'],
        [/\bCLI\b/g, 'ce ele i'],
        [/\bAPI\b/g, 'a pe i'],
        [/\bJSON\b/g, 'jeison'],
        [/\bMP4\b/g, 'eme pe cuatro'],
        [/\bMP3\b/g, 'eme pe tres'],
        [/\bWAV\b/g, 'guav'],
        [/\bTTS\b/g, 'te te ese'],
        [/\bMD5\b/g, 'eme de cinco'],
        [/\bPCM\b/g, 'pe ce eme'],
        [/\bJS\b/g, 'jota ese'],
        [/\bMLGPO\b/g, 'eme ele ge pe o'],
        [/\bGPOs\b/g, 'ge pe os'],
        [/\bGPO\b/g, 'ge pe o'],
        [/\bGPC\b/g, 'ge pe ce'],
        [/\bGPT\b/g, 'ge pe te'],
        [/\bGPP\b/g, 'ge pe pe'],
        [/\bGUID\b/g, 'ge u i de'],
        [/\bDFSR\b/g, 'de efe ese erre'],
        [/\bRPC\b/g, 'erre pe ce'],
        [/\bLDAP\b/g, 'ele dap'],
        [/\bOUs\b/g, 'o us'],
        [/\bOU\b/g, 'o u'],
        [/\bACLs\b/g, 'a ce eles'],
        [/\bACL\b/g, 'a ce ele'],
        [/\bNTFS\b/g, 'ene te efe ese'],
        [/\bVLANs\b/g, 've lans'],
        [/\bVLAN\b/g, 've lan'],
        [/\bDMZ\b/g, 'de eme zeta'],
        [/\bBGP\b/g, 'be ge pe'],
        [/\bNAT\b/g, 'ene a te'],
        [/\bPAT\b/g, 'pe a te'],
        [/\bSMB\b/g, 'ese eme be'],
        [/\bTCP\b/g, 'te ce pe'],
        [/\bUDP\b/g, 'u de pe'],
        [/\bDNS\b/g, 'de ene ese'],
        [/\bDHCP\b/g, 'de hache ce pe'],
        [/\bICMP\b/g, 'i ce eme pe'],
        [/\bARP\b/g, 'a erre pe'],
        [/\bMTU\b/g, 'eme te u'],
        [/\bCIDR\b/g, 'ce i de erre'],
        [/\bIPv4\b/gi, 'i pe versión cuatro'],
        [/\bIPv6\b/gi, 'i pe versión seis'],
        [/\bHTTPS\b/g, 'hache te te pe ese'],
        [/\bHTTP\b/g, 'hache te te pe'],
        [/\bTLS\b/g, 'te ele ese'],
        [/\bSSH\b/g, 'ese ese hache'],
        [/\bVPN\b/g, 've pe ene'],
        [/\bRAID\b/g, 'erre a i de'],
        [/\bRAM\b/g, 'erre a eme'],
        [/\bCPU\b/g, 'ce pe u'],
        [/\bSSD\b/g, 'ese ese de'],
        [/\bHDD\b/g, 'hache de de'],
        [/\bNVMe\b/gi, 'ene ve eme e'],
        [/\bXML\b/g, 'equis eme ele'],
        [/\bSQL\b/g, 'ese cu ele'],
        [/\bIP\b/g, 'i pe'],
        [/\bGbps\b/gi, 'gigabits por segundo'],
        [/\bMbps\b/gi, 'megabits por segundo'],
        [/\bKbps\b/gi, 'kilobits por segundo']
    ];

    for (const [regex, replacement] of acronymMap) {
        s = s.replace(regex, replacement);
    }

    s = s.replace(/[*_`~>|«»"]/g, ' ');
    s = s.replace(/:\s*\./g, '.');
    s = s.replace(/,\s*\./g, '.');
    s = s.replace(/,\s*:/g, ':');
    s = s.replace(/,\s*,+/g, ',');
    s = s.replace(/\s+([,.;:!?])/g, '$1');
    s = s.replace(/\s+/g, ' ').trim();

    return enforceBreathableCadence(s);
}

export function buildNarratorSteps(rawText: string, isTtsFile: boolean = true): NarratorStep[] {
    if (!rawText || !rawText.trim()) return [];
    const sections: SectionText[] = parseTtsSections(rawText, !isTtsFile);

    return sections
        .map((s, idx) => {
            const numStr = String(idx + 1).padStart(2, '0');
            const phonetic = sanitizeAndPhoneticizeTts(s.text) || s.text.trim();
            return {
                id: `step_${idx}`,
                index: idx,
                indexLabel: `Escena ${numStr}`,
                title: cleanSectionTitle(s.title) || `Escena ${numStr}`,
                level: s.level || 2,
                mediaAnchor: s.mediaAnchor,
                sceneAnchor: s.sceneAnchor || s.mediaAnchor,
                phoneticText: phonetic,
                rawText: s.text
            };
        })
        .filter(st => st.phoneticText.length > 3);
}
