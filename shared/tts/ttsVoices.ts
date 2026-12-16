export interface GoogleActingStylePreset {
    id: string;
    label: string;
    instruction: string;
}

export interface NaturalVoiceOption {
    id: string;
    name: string;
    gender: string;
}

export interface TtsBucketCategory {
    id: 'viejas' | 'nuevas';
    label: string;
    description: string;
}

export interface TtsBucketOption {
    id: string;
    category: 'viejas' | 'nuevas';
    label: string;
    shortLabel: string;
    supportsExtendedVoices: boolean;
}

export const DEFAULT_GOOGLE_TTS_BUCKET = '3.1-flash';

export const GOOGLE_TTS_BUCKET_CATEGORIES: TtsBucketCategory[] = [
    {
        id: 'viejas',
        label: 'Bolsas Viejas (Clásicas · Uso común)',
        description: '30 voces clásicas. Cuotas independientes por modelo; no tocan las bolsas 3.8.'
    },
    {
        id: 'nuevas',
        label: 'Bolsas Nuevas 3.8 (+116 voces ES · Especiales)',
        description: '2,150 voces (53 AR, 33 MX, 22 ES) + estilo estructurado por speech_metadata.'
    }
];

export const GOOGLE_TTS_BUCKETS: TtsBucketOption[] = [
    { id: '3.1-flash', category: 'viejas', label: '3.1 Flash TTS (Principal común ★)', shortLabel: '3.1 Flash', supportsExtendedVoices: false },
    { id: '2.5-flash', category: 'viejas', label: '2.5 Flash TTS (Respaldo viejo · Lenta)', shortLabel: '2.5 Flash', supportsExtendedVoices: false },
    { id: 'live-2.5', category: 'viejas', label: 'Live 2.5 Native Audio (WebSocket · Emergencia)', shortLabel: 'Live 2.5', supportsExtendedVoices: false },
    { id: 'viejas-auto', category: 'viejas', label: 'Auto Viejas (3.1 → 2.5 → Live 2.5)', shortLabel: 'Auto Viejas', supportsExtendedVoices: false },
    { id: '3.8-flash', category: 'nuevas', label: '3.8 Flash TTS (Máxima calidad · +116 voces ES ★)', shortLabel: '3.8 Flash', supportsExtendedVoices: true },
    { id: '3.8-lite', category: 'nuevas', label: '3.8 Flash-Lite TTS (Bolsa 3.8 aparte · Rápida)', shortLabel: '3.8 Lite', supportsExtendedVoices: true },
    { id: 'nuevas-auto', category: 'nuevas', label: 'Auto Nuevas 3.8 (3.8 Flash → 3.8 Lite)', shortLabel: 'Auto 3.8', supportsExtendedVoices: true }
];

export const GOOGLE_CLASSIC_30_VOICES: string[] = [
    'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe',
    'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux',
    'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Puck', 'Pulcherrima',
    'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel',
    'Vindemiatrix', 'Zephyr', 'Zubenelgenubi'
];

export const DEFAULT_GOOGLE_ACTING_STYLE =
    'Lee en español neutro latinoamericano con voz cálida, serena y natural de docente universitario, con pausas humanas en cada punto y énfasis claro en las ideas clave';

export const GOOGLE_ACTING_STYLE_PRESETS: GoogleActingStylePreset[] = [
    {
        id: 'docente_neutro',
        label: 'Docente neutro cálido y pausado ★',
        instruction: DEFAULT_GOOGLE_ACTING_STYLE
    },
    {
        id: 'dinamica_clara',
        label: 'Explicación dinámica en español neutro',
        instruction:
            'Lee en español neutro latinoamericano con energía amable, ritmo fluido y cercanía, explicando de forma clara y atrapante como en una clase particular'
    },
    {
        id: 'publicidad_energetica',
        label: 'Publicidad / Comercial enérgico (Fenrir/Puck)',
        instruction:
            'Lee en español neutro latinoamericano como locutor comercial de alto impacto: ritmo ágil, energía alta, sonrisa vocal y énfasis vendedor en beneficios y ofertas'
    },
    {
        id: 'narrador_documental',
        label: 'Locución motion graphics / documental (neutro)',
        instruction:
            'Lee en español neutro latinoamericano con dicción limpia de locutor audiovisual, ritmo firme pero respirable, pausas claras entre escenas y énfasis elegante en los conceptos clave'
    },
    {
        id: 'repaso_examen',
        label: 'Repaso firme de examen (neutro)',
        instruction:
            'Lee en español neutro latinoamericano con tono firme, enfocado y pausado, destacando reglas clave y trampas como en un repaso previo a examen'
    },
    {
        id: 'calma_profunda',
        label: 'Muy calmo y lento (neutro)',
        instruction:
            'Lee en español neutro latinoamericano despacio, muy calmo y relajado, dejando respirar cada oración para facilitar la comprensión profunda'
    }
];

export const GOOGLE_NATURAL_VOICES: NaturalVoiceOption[] = [
    { id: 'Charon', name: 'Charon (Masculina Serena y Profunda ★)', gender: 'Male' },
    { id: 'Aoede', name: 'Aoede (Femenina Cálida Natural)', gender: 'Female' },
    { id: 'Kore', name: 'Kore (Femenina Clara y Docente)', gender: 'Female' },
    { id: 'Zephyr', name: 'Zephyr (Femenina Suave)', gender: 'Female' },
    { id: 'Puck', name: 'Puck (Masculina Cercana y Dinámica)', gender: 'Male' },
    { id: 'Fenrir', name: 'Fenrir (Masculina Enérgica)', gender: 'Male' }
];
