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
