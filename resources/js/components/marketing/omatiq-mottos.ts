import {
    Crown,
    GraduationCap,
    HandHeart,
    Lightbulb,
    PartyPopper,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type OmatiqMotto = {
    icon: LucideIcon;
    color: 'orange' | 'blue' | 'mint' | 'purple';
    title: string;
    text: string;
};

/** Lima motto OMATIQ: melayani, membahagiakan, memuliakan, mengedukasi, menginspirasi. */
export const omatiqMottos: OmatiqMotto[] = [
    {
        icon: HandHeart,
        color: 'orange',
        title: 'Melayani',
        text: 'Pelayanan terbaik untuk adik-adik yatim & dhuafa: makanan bergizi, kamar nyaman, dan kendaraan yang aman.',
    },
    {
        icon: PartyPopper,
        color: 'mint',
        title: 'Membahagiakan',
        text: 'Hiburan terbaik yang tetap edukatif, agar mereka pulang membawa memori indah dari panggung nasional.',
    },
    {
        icon: Crown,
        color: 'blue',
        title: 'Memuliakan',
        text: 'Mereka datang dari penjuru negeri membawa nama keluarga dan daerah. Kami menjamu dengan penuh hormat.',
    },
    {
        icon: GraduationCap,
        color: 'purple',
        title: 'Mengedukasi',
        text: 'Edutour dan kegiatan bernilai edukasi tinggi, supaya wawasan baru ikut pulang bersama mereka.',
    },
    {
        icon: Lightbulb,
        color: 'orange',
        title: 'Menginspirasi',
        text: 'Kisah tokoh, seniman, dan sahabat inspiratif untuk memicu semangat belajar yang lebih besar.',
    },
];
