import { ArrowUpRight, Mail, ShieldCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type LegalSection = {
    id: string;
    title: string;
    paragraphs?: string[];
    items?: string[];
    note?: string;
};

export const LegalPageShell = ({
    eyebrow,
    title,
    description,
    updatedAt,
    icon: Icon = ShieldCheck,
    sections,
}: {
    eyebrow: string;
    title: string;
    description: string;
    updatedAt: string;
    icon?: LucideIcon;
    sections: LegalSection[];
}) => (
    <>
        <section className="relative overflow-hidden bg-[#17524A] px-5 pt-32 pb-16 sm:pt-36 lg:px-8">
            <div className="absolute -top-24 -left-16 h-72 w-72 rounded-full bg-[#56CCF2]/20 blur-3xl" />
            <div className="absolute right-0 bottom-0 h-64 w-64 rounded-full bg-[#E5BE1E]/20 blur-3xl" />

            <div className="relative mx-auto max-w-7xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-black tracking-wide text-white uppercase">
                    <Icon className="h-4 w-4 text-[#E5BE1E]" />
                    {eyebrow}
                </span>
                <h1 className="mt-5 max-w-3xl text-3xl leading-tight font-black tracking-tight text-white sm:text-4xl md:text-5xl">
                    {title}
                </h1>
                <p className="mt-4 max-w-2xl text-sm leading-8 text-white/75 sm:text-base">
                    {description}
                </p>
                <p className="mt-6 inline-flex items-center gap-2 rounded-xl bg-black/20 px-4 py-2 text-xs font-bold text-white/80">
                    Terakhir diperbarui: {updatedAt}
                </p>
            </div>
        </section>

        <section className="px-5 py-14 lg:px-8 lg:py-16">
            <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[280px_minmax(0,1fr)]">
                <aside className="lg:sticky lg:top-28 lg:self-start">
                    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
                        <p className="text-xs font-black tracking-[0.18em] text-[#64748B] uppercase">
                            Daftar Isi
                        </p>
                        <nav className="mt-4 space-y-1">
                            {sections.map((section, index) => (
                                <a
                                    key={section.id}
                                    href={`#${section.id}`}
                                    className="group flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#64748B] transition hover:bg-[#17524A]/5 hover:text-[#17524A]"
                                >
                                    <span className="text-xs font-black text-[#17524A]/40 group-hover:text-[#17524A]">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <span>{section.title}</span>
                                </a>
                            ))}
                        </nav>
                    </div>

                    <div className="mt-4 rounded-3xl bg-[#17524A] p-5 text-white">
                        <Mail className="h-5 w-5 text-[#E5BE1E]" />
                        <p className="mt-3 text-sm font-bold">
                            Butuh klarifikasi?
                        </p>
                        <p className="mt-1 text-xs leading-6 text-white/75">
                            Tim OMATIQ siap membantu pertanyaan seputar dokumen
                            ini pada hari kerja.
                        </p>
                        <a
                            href="mailto:info@yatimmandiri.org"
                            className="mt-4 inline-flex items-center gap-1 text-xs font-black text-[#E5BE1E] hover:underline"
                        >
                            info@yatimmandiri.org
                            <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                    </div>
                </aside>

                <article className="space-y-6">
                    {sections.map((section, index) => (
                        <div
                            key={section.id}
                            id={section.id}
                            className="scroll-mt-28 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8"
                        >
                            <div className="flex items-start gap-3">
                                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#17524A]/10 text-xs font-black text-[#17524A]">
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <h2 className="text-lg font-black text-[#1E293B] sm:text-xl">
                                    {section.title}
                                </h2>
                            </div>

                            {section.paragraphs?.map((paragraph) => (
                                <p
                                    key={paragraph}
                                    className="mt-4 text-sm leading-8 text-[#475569]"
                                >
                                    {paragraph}
                                </p>
                            ))}

                            {section.items && (
                                <ul className="mt-4 space-y-2.5">
                                    {section.items.map((item) => (
                                        <li
                                            key={item}
                                            className="flex gap-2.5 text-sm leading-7 text-[#475569]"
                                        >
                                            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#17524A]" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {section.note && (
                                <p className="mt-5 rounded-2xl bg-[#FBF4DC] px-4 py-3 text-xs leading-6 font-semibold text-[#7A5C00]">
                                    {section.note}
                                </p>
                            )}
                        </div>
                    ))}

                    <div className="rounded-3xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6">
                        <p className="text-sm leading-7 text-[#64748B]">
                            Dengan mendaftar dan mengikuti rangkaian OMATIQ,
                            peserta serta orang tua/wali menyatakan telah
                            membaca dan menyetujui dokumen ini. Pertanyaan dapat
                            disampaikan melalui email resmi OMATIQ atau WhatsApp
                            panitia pada hari kerja.
                        </p>
                    </div>
                </article>
            </div>
        </section>
    </>
);
