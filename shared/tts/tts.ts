export function sanitizeTtsText(text: string): string {
    if (!text) return '';
    let clean = text;

    clean = clean.replace(/```[\s\S]*?```/g, '');
    clean = clean.replace(/`<[^>]+>`/g, '');

    clean = clean.replace(/!\[(.*?)\]\(.*?\)/g, '$1');
    clean = clean.replace(/\[(.*?)\]\(.*?\)/g, '$1');

    clean = clean.replace(/\|/g, '. ');
    clean = clean.replace(/^[-\s|:]+$/gm, '');

    clean = clean.replace(/\\d?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1 sobre $2');
    clean = clean.replace(/\\d?frac\s*([^{}\s]+)\s*([^{}\s]+)/g, '$1 sobre $2');

    clean = clean.replace(/\\sqrt\s*\[(.*?)\]\s*\{([^{}]+)\}/g, 'raíz $1 de $2');
    clean = clean.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'raíz cuadrada de $1');

    clean = clean.replace(/\^2\b/g, ' al cuadrado');
    clean = clean.replace(/\^3\b/g, ' al cubo');
    clean = clean.replace(/\^\{([^{}]+)\}/g, ' elevado a la $1');
    clean = clean.replace(/\^([0-9a-zA-Z]+)/g, ' elevado a la $1');

    clean = clean.replace(/_\{0\}/g, ' sub cero');
    clean = clean.replace(/_0\b/g, ' sub cero');
    clean = clean.replace(/_\{([^{}]+)\}/g, ' sub $1');
    clean = clean.replace(/_([0-9a-zA-Z])/g, ' sub $1');

    clean = clean.replace(/\\alpha\b/gi, 'alfa');
    clean = clean.replace(/\\beta\b/gi, 'beta');
    clean = clean.replace(/\\gamma\b/gi, 'gama');
    clean = clean.replace(/\\delta\b/gi, 'delta');
    clean = clean.replace(/\\theta\b/gi, 'tita');
    clean = clean.replace(/\\lambda\b/gi, 'lamda');
    clean = clean.replace(/\\mu\b/gi, 'mu');
    clean = clean.replace(/\\pi\b/gi, 'pi');
    clean = clean.replace(/\\sigma\b/gi, 'sigma');
    clean = clean.replace(/\\omega\b/gi, 'omega');
    clean = clean.replace(/\\Omega\b/g, 'ohmios');
    clean = clean.replace(/\\infty\b/gi, 'infinito');

    clean = clean.replace(/\\cdot\b/g, ' por ');
    clean = clean.replace(/\\times\b/g, ' por ');
    clean = clean.replace(/\\pm\b/g, ' más o menos ');
    clean = clean.replace(/\\approx\b/g, ' aproximadamente igual a ');
    clean = clean.replace(/\\neq\b/g, ' diferente de ');
    clean = clean.replace(/\\le\b|\\leq\b/g, ' menor o igual que ');
    clean = clean.replace(/\\ge\b|\\geq\b/g, ' mayor o igual que ');
    clean = clean.replace(/\\int\b/g, 'integral de ');
    clean = clean.replace(/\\sum\b/g, 'suma de ');
    clean = clean.replace(/\\log\b/g, 'logaritmo de ');
    clean = clean.replace(/\\ln\b/g, 'logaritmo natural de ');
    clean = clean.replace(/\\sin\b|\\sen\b/g, 'seno de ');
    clean = clean.replace(/\\cos\b/g, 'coseno de ');
    clean = clean.replace(/\\tan\b|\\tg\b/g, 'tangente de ');

    clean = clean.replace(/\\[a-zA-Z]+\s*\{([^{}]+)\}/g, '$1');
    clean = clean.replace(/\\[a-zA-Z]+/g, ' ');

    clean = clean.replace(/\$\$|\$|\\\(|\\\)|\\\[|\\\]/g, ' ');

    clean = clean.replace(/\bdbm\b/gi, 'decibeles milivatios');
    clean = clean.replace(/\bdbw\b/gi, 'decibeles vatios');
    clean = clean.replace(/\bdb\b/gi, 'decibeles');
    clean = clean.replace(/\bkhz\b/gi, 'kilohertz');
    clean = clean.replace(/\bmhz\b/gi, 'megahertz');
    clean = clean.replace(/\bghz\b/gi, 'gigahertz');
    clean = clean.replace(/\bhz\b/gi, 'hertz');
    clean = clean.replace(/\bkbps\b/gi, 'kilobits por segundo');
    clean = clean.replace(/\bmbps\b/gi, 'megabits por segundo');
    clean = clean.replace(/\bgbps\b/gi, 'gigabits por segundo');
    clean = clean.replace(/\bsnr\b/gi, 'relación señal a ruido');

    clean = clean.replace(/\([bB]\)/g, 'be');
    clean = clean.replace(/\b[bB][\)\.\:]/g, 'be ');
    clean = clean.replace(/\bapartados?\s+([a-zA-Za-z])\s+y\s+b\b/gi, 'apartados $1 y be');
    clean = clean.replace(/\bincisos?\s+([a-zA-Za-z])\s+y\s+b\b/gi, 'incisos $1 y be');
    clean = clean.replace(/\b(inciso|apartado|opción|item|letra|sección)\s+[bB]\b/gi, '$1 be');
    clean = clean.replace(/\b[bB]\b/g, 'be');

    clean = clean.replace(/§\d+/g, '');
    clean = clean.replace(/^[#]{1,6}\s+/gm, '');
    clean = clean.replace(/[*_`~>]/g, ' ');

    clean = clean.replace(/\s+/g, ' ');
    clean = clean.replace(/\.\s*\./g, '.');

    return clean.trim();
}
