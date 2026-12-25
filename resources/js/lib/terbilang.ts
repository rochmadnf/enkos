const digits = [
    'nol',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
];
const scales = ['', 'ribu', 'juta', 'miliar', 'triliun', 'kuadriliun'];

function spellHundreds(value: number): string {
    if (value < 12) return digits[value];
    if (value < 20) return `${digits[value - 10]} belas`;

    const divisor = value < 100 ? 10 : 100;
    const leading = digits[Math.floor(value / divisor)];
    const prefix = divisor === 10 ? `${leading} puluh` : value < 200 ? 'seratus' : `${leading} ratus`;
    const remainder = value % divisor;

    return remainder === 0 ? prefix : `${prefix} ${spellHundreds(remainder)}`;
}

export function terbilangRupiah(value: number): string {
    if (!Number.isSafeInteger(value) || value < 0) return '';
    if (value === 0) return 'Nol rupiah';

    const groups: string[] = [];
    let remaining = value;
    for (const scale of scales) {
        const group = remaining % 1000;
        if (group > 0) {
            const words = scale === 'ribu' && group === 1 ? 'seribu' : `${spellHundreds(group)} ${scale}`.trimEnd();
            groups.unshift(words);
        }
        remaining = Math.floor(remaining / 1000);
        if (remaining === 0) break;
    }

    const text = groups.join(' ');
    return `${text[0].toUpperCase()}${text.slice(1)} rupiah`;
}
