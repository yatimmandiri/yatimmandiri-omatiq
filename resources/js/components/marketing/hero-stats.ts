export type HeroStats = {
    season?: number;
    seasonParticipants?: number;
    activeOlimpiade?: number;
    learningSanggars?: number;
    binaanYears?: number;
    binaanTotal?: number;
    participantYears?: number;
    participantTotal?: number;
};

/** Angka capaian OMATIQ yang sama dipakai di hero beranda dan halaman About. */
export const getHeroStats = (stats: HeroStats = {}) => {
    const season = stats.season ?? new Date().getFullYear();
    const binaanYears = stats.binaanYears ?? 10;
    const participantYears = stats.participantYears ?? 11;

    return [
        {
            label: `Peserta OMATIQ ${season}`,
            value: stats.seasonParticipants ?? 0,
        },
        { label: 'Cabang Olimpiade', value: stats.activeOlimpiade ?? 0 },
        { label: 'Sanggar Belajar', value: stats.learningSanggars ?? 0 },
        {
            label: `Binaan ${binaanYears} Tahun`,
            value: stats.binaanTotal ?? 50000,
        },
        {
            label: `Peserta ${participantYears} Tahun`,
            value: stats.participantTotal ?? 35000,
        },
    ];
};

export const formatStatNumber = (value: number) => {
    if (value >= 1000) {
        const formatted = value / 1000;

        return `${Number.isInteger(formatted) ? formatted : formatted.toFixed(1)}K+`;
    }

    return value > 0 ? value.toLocaleString('id-ID') : '0';
};
