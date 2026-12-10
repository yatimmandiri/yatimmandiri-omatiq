import { LegalPageShell } from '@/components/marketing/legal-page';
import type { LegalSection } from '@/components/marketing/legal-page';
import { Lock } from 'lucide-react';

const UPDATED_AT = '10 Desember 2026';

const sections: LegalSection[] = [
    {
        id: 'pendahuluan',
        title: 'Pendahuluan',
        paragraphs: [
            "OMATIQ adalah olimpiade nasional Al-Qur'an dan Matematika untuk anak yatim, dhuafa, dan pelajar Indonesia yang diselenggarakan oleh Laznas Yatim Mandiri. Kebijakan Privasi ini menjelaskan bagaimana kami mengumpulkan, menggunakan, menyimpan, dan melindungi data pribadi peserta, orang tua/wali, pendamping, dan pengunjung situs OMATIQ.",
            'Kebijakan ini disusun mengacu pada Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi, Peraturan Pemerintah Nomor 71 Tahun 2019, serta praktik pelindungan data yang berlaku pada penyelenggaraan kompetisi pendidikan di Indonesia.',
        ],
    },
    {
        id: 'data-yang-dikumpulkan',
        title: 'Data yang Kami Kumpulkan',
        items: [
            'Identitas peserta: nama lengkap, nama panggilan, NIK, jenis kelamin, tempat dan tanggal lahir, jenjang pendidikan, serta nama sekolah atau sanggar.',
            'Data kontak: nomor WhatsApp orang tua/wali atau pendamping, alamat domisili, dan alamat email.',
            'Dokumen pendukung: kartu pelajar, kartu keluarga, foto peserta, surat keterangan yatim/dhuafa, dan dokumen lain yang diminta panitia.',
            'Data pembayaran: nominal, metode pembayaran, dan bukti transfer yang Anda unggah.',
            'Data operasional acara: kehadiran, riwayat check-in gate, konsumsi, penjemputan, dan riwayat penyaluran perlengkapan.',
            'Data teknis: alamat IP, jenis perangkat, peramban, dan halaman yang diakses pada situs OMATIQ.',
        ],
        note: 'OMATIQ tidak pernah meminta kata sandi, kode OTP, atau data kartu perbankan melalui pesan pribadi, media sosial, maupun tautan di luar domain resmi omatiq.',
    },
    {
        id: 'tujuan-pemrosesan',
        title: 'Dasar dan Tujuan Pemrosesan',
        paragraphs: [
            'Kami memproses data pribadi atas dasar persetujuan orang tua/wali, pelaksanaan perjanjian pendaftaran, serta kewajiban hukum penyelenggara. Data digunakan untuk:',
        ],
        items: [
            'Memverifikasi identitas dan kelayakan peserta, termasuk memastikan satu NIK hanya terdaftar pada satu cabang olimpiade dalam satu tahun penyelenggaraan.',
            'Menghubungi orang tua/wali terkait jadwal, pembayaran, kelengkapan berkas, dan informasi teknis acara.',
            'Mengelola logistik acara: kartu peserta, akomodasi, konsumsi, transportasi, penjemputan, dan penyerahan perlengkapan.',
            'Menyusun laporan penyelenggaraan, evaluasi program, dan pelaporan kepada mitra atau sponsor dalam bentuk agregat.',
            'Memenuhi kewajiban hukum, audit, dan penyelesaian sengketa.',
        ],
    },
    {
        id: 'peran-orang-tua',
        title: 'Peran Orang Tua/Wali dan Peserta Anak',
        paragraphs: [
            'Karena sebagian besar peserta adalah anak, pendaftaran wajib dilakukan atau disetujui oleh orang tua/wali. Persetujuan diberikan saat pendaftaran dan dapat ditarik kembali dengan konsekuensi peserta tidak dapat mengikuti rangkaian acara yang sedang berjalan.',
            'Orang tua/wali bertanggung jawab atas kebenaran data yang diberikan. Data yang tidak sesuai dapat menyebabkan verifikasi ditolak atau peserta didiskualifikasi tanpa pengembalian biaya.',
        ],
    },
    {
        id: 'pembayaran',
        title: 'Pembayaran dan Bukti Transaksi',
        paragraphs: [
            'Bukti pembayaran yang diunggah hanya digunakan untuk keperluan verifikasi administrasi oleh panitia yang berwenang. Berkas disimpan pada penyimpanan terbatas dan tidak ditampilkan pada halaman publik.',
            'Untuk keperluan audit keuangan, catatan transaksi dapat disimpan lebih lama sesuai ketentuan perpajakan dan kebijakan keuangan Yatim Mandiri.',
        ],
    },
    {
        id: 'dokumentasi',
        title: 'Dokumentasi dan Publikasi Kegiatan',
        paragraphs: [
            'Panitia mendokumentasikan kegiatan OMATIQ dalam bentuk foto dan video untuk kebutuhan publikasi, laporan, dan materi promosi program. Publikasi tidak akan menampilkan NIK, nomor kartu keluarga, alamat rumah lengkap, atau data sensitif lainnya.',
            'Orang tua/wali dapat mengajukan keberatan atas penggunaan dokumentasi yang memuat wajah anak dengan menghubungi panitia melalui kontak resmi.',
        ],
    },
    {
        id: 'pembagian-data',
        title: 'Pembagian Data dengan Pihak Ketiga',
        paragraphs: [
            'Data pribadi tidak diperjualbelikan. Kami hanya membagikan data yang relevan kepada pihak berikut:',
        ],
        items: [
            'Panitia, verifikator, dan pendamping yang bertugas pada rangkaian acara.',
            'Mitra teknologi dan penyedia layanan yang membantu operasional situs, penyimpanan berkas, dan pengiriman pesan.',
            'Vendor akomodasi, konsumsi, transportasi, dan keamanan yang terikat perjanjian kerahasiaan.',
            'Sponsor dan mitra program, dalam bentuk data agregat atau anonim, kecuali Anda memberikan persetujuan tertulis untuk hal lain.',
            'Aparat penegak hukum atau instansi berwenang, apabila diwajibkan oleh peraturan perundang-undangan.',
        ],
    },
    {
        id: 'penyimpanan',
        title: 'Penyimpanan dan Retensi',
        paragraphs: [
            'Data disimpan pada server yang dikelola Yatim Mandiri dengan akses terbatas berdasarkan peran. Data pendaftaran dan operasional acara disimpan paling lama tiga tahun setelah penyelenggaraan, sedangkan dokumen keuangan disimpan sesuai kewajiban perpajakan yang berlaku.',
            'Setelah masa retensi berakhir, data dihapus atau dianonimkan sehingga tidak dapat dikaitkan kembali dengan individu tertentu.',
        ],
    },
    {
        id: 'keamanan',
        title: 'Keamanan Data',
        items: [
            'Akses ke sistem OMATIQ dibatasi berdasarkan peran pengguna dan diaudit secara berkala.',
            'Setiap akun panitia memiliki kredensial pribadi dan wajib menjaga kerahasiaannya.',
            'Berkas unggahan disimpan pada penyimpanan terbatas, bukan pada direktori publik.',
            'Kami menerapkan pemantauan aktivitas untuk mendeteksi akses tidak sah dan akan memberitahukan pihak terkait apabila terjadi insiden pelindungan data pribadi sesuai ketentuan.',
        ],
    },
    {
        id: 'hak-anda',
        title: 'Hak Anda sebagai Subjek Data',
        paragraphs: [
            'Anda memiliki hak-hak berikut atas data pribadi yang kami simpan:',
        ],
        items: [
            'Meminta informasi tentang data pribadi yang kami simpan dan cara pemrosesannya.',
            'Meminta perbaikan data yang tidak akurat atau tidak lengkap.',
            'Meminta penghapusan data apabila tujuan pemrosesan telah selesai dan tidak ada kewajiban hukum yang menghalangi.',
            'Menarik kembali persetujuan atas pemrosesan tertentu, misalnya penggunaan dokumentasi untuk publikasi.',
            'Mengajukan keberatan atas pemrosesan yang dinilai tidak sesuai dengan tujuan pendaftaran.',
        ],
        note: 'Permintaan dapat diajukan melalui info@yatimmandiri.org dengan menyertakan nama peserta, nomor pendaftaran, dan jenis permintaan. Kami akan menindaklanjuti paling lama 14 hari kerja.',
    },
    {
        id: 'cookie',
        title: 'Cookie dan Teknologi Pelacakan',
        paragraphs: [
            'Situs OMATIQ menggunakan cookie esensial untuk menjaga sesi login, mengingat preferensi tampilan, dan mengamankan formulir. Kami tidak menggunakan cookie periklanan pihak ketiga untuk menargetkan anak-anak.',
            'Anda dapat mengatur pembatasan cookie melalui peramban. Menonaktifkan cookie esensial dapat membuat sebagian fitur, seperti pendaftaran dan dasbor peserta, tidak berfungsi sebagaimana mestinya.',
        ],
    },
    {
        id: 'perubahan',
        title: 'Perubahan Kebijakan',
        paragraphs: [
            'Kebijakan ini dapat diperbarui mengikuti perubahan layanan, teknologi, atau peraturan. Versi terbaru selalu ditampilkan pada halaman ini beserta tanggal pembaruan. Perubahan material akan diinformasikan melalui kanal resmi OMATIQ.',
        ],
    },
    {
        id: 'kontak',
        title: 'Kontak',
        paragraphs: [
            'Pertanyaan, permintaan, atau keluhan terkait pelindungan data pribadi dapat disampaikan kepada:',
            'Laznas Yatim Mandiri — Divisi OMATIQ, Jalan Raya Jambangan 70, Surabaya, Jawa Timur, Indonesia. Email: info@yatimmandiri.org. Telepon: (031) 8283 488.',
        ],
    },
];

export default function PrivacyPolicyPage() {
    return (
        <LegalPageShell
            eyebrow="Kebijakan Privasi"
            title="Bagaimana OMATIQ menjaga data peserta"
            description="Kami hanya mengumpulkan data yang dibutuhkan untuk menyelenggarakan olimpiade, menjaganya dengan akses terbatas, dan memberi Anda kendali atas data tersebut."
            updatedAt={UPDATED_AT}
            icon={Lock}
            sections={sections}
        />
    );
}
