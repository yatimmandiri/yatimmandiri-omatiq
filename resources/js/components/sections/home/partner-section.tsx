import { SectionHeader } from '@/components/marketing/marketing-components';
import type { PartnerLogo } from '@/components/marketing/site-data';
import { partnerLogos } from '@/components/marketing/site-data';
import { Autoplay } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';

export const PartnerSection = ({ data }: { data?: PartnerLogo[] }) => {
    const activeLogos =
        data?.filter((item) => Boolean(item.src || item.logo_url)) ?? [];
    const baseLogos = activeLogos.length > 0 ? activeLogos : partnerLogos;
    const marqueeLogos = ensureMarqueeDensity(baseLogos);

    return (
        <section className="px-5 py-16 lg:px-8">
            <div className="mx-auto max-w-7xl">
                <SectionHeader
                    eyebrow="Mitra & Kerjasama"
                    title="Didukung mitra dan sponsor terbaik"
                    description="Kolaborasi bersama sekolah, TPQ, komunitas guru, dan mitra nasional agar OMATIQ menjangkau lebih banyak anak yatim dan dhuafa di seluruh Indonesia."
                />
                <div className="relative mt-10 overflow-hidden rounded-[32px] bg-white p-4 shadow-sm ring-1 ring-slate-100 sm:p-6">
                    <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-white to-transparent sm:w-16" />
                    <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white to-transparent sm:w-16" />

                    <div className="space-y-3">
                        {[0, 1, 2].map((rowIndex) => (
                            <LogoRow
                                key={rowIndex}
                                logos={rotateLogos(marqueeLogos, rowIndex * 3)}
                                reverse={rowIndex % 2 === 1}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
};

const LogoRow = ({
    logos,
    reverse,
}: {
    logos: PartnerLogo[];
    reverse: boolean;
}) => (
    <Swiper
        modules={[Autoplay]}
        loop
        watchOverflow
        allowTouchMove={false}
        speed={7000}
        slidesPerView={2}
        spaceBetween={12}
        autoplay={{
            delay: 0,
            disableOnInteraction: false,
            pauseOnMouseEnter: false,
            reverseDirection: reverse,
        }}
        breakpoints={{
            640: { slidesPerView: 3, spaceBetween: 12 },
            1024: { slidesPerView: 4, spaceBetween: 16 },
        }}
        className="py-1"
    >
        {logos.map((logo, index) => {
            const imageSrc = logo.src || logo.logo_url || '';
            const safeWebsiteUrl = isHttpUrl(logo.website_url)
                ? logo.website_url
                : null;
            const cardContent = (
                <img
                    src={imageSrc}
                    alt={`Logo ${logo.name}`}
                    title={logo.name}
                    loading="lazy"
                    className="max-h-12 w-auto max-w-full object-contain transition duration-300 group-hover:scale-105"
                />
            );

            return (
                <SwiperSlide key={`${logo.id ?? logo.name}-${index}`}>
                    {safeWebsiteUrl ? (
                        <a
                            href={safeWebsiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={logo.name}
                            className="group flex h-24 items-center justify-center rounded-2xl border border-slate-100 bg-white px-4 transition duration-300 hover:border-[#17524A]/20 hover:shadow-md hover:shadow-[#17524A]/10"
                        >
                            {cardContent}
                        </a>
                    ) : (
                        <div className="group flex h-24 items-center justify-center rounded-2xl border border-slate-100 bg-white px-4 transition duration-300 hover:border-[#17524A]/20 hover:shadow-md hover:shadow-[#17524A]/10">
                            {cardContent}
                        </div>
                    )}
                </SwiperSlide>
            );
        })}
    </Swiper>
);

const ensureMarqueeDensity = (logos: PartnerLogo[]): PartnerLogo[] => {
    if (logos.length === 0 || logos.length >= 8) {
        return logos;
    }

    const filled: PartnerLogo[] = [];

    while (filled.length < 8) {
        filled.push(...logos);
    }

    return filled;
};

const rotateLogos = (logos: PartnerLogo[], offset: number) =>
    logos.map((_, index) => logos[(index + offset) % logos.length]);

const isHttpUrl = (value?: string | null): value is string =>
    Boolean(value && /^https?:\/\//i.test(value));
