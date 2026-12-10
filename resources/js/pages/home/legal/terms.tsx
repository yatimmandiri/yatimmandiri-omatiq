import { LegalPageShell } from '@/components/marketing/legal-page';
import type { LegalSection } from '@/components/marketing/legal-page';
import { Scale } from 'lucide-react';

const UPDATED_AT = '10 Desember 2026';

const sections: LegalSection[] = [
    {
        id: 'ketentuan-umum',
        title: 'Ketentuan Umum',
        paragraphs: [
            "Syarat dan Ketentuan ini merupakan kesepakatan antara peserta, orang tua/wali, serta pendamping dengan Laznas Yatim Mandiri sebagai penyelenggara Olimpiade Nasional Al-Qur'an dan Matematika (OMATIQ).",
            'Dengan mendaftar, mengunggah berkas, atau mengikuti rangkaian OMATIQ, Anda menyatakan telah membaca, memahami, dan menyetujui seluruh ketentuan pada dokumen ini beserta Kebijakan Privasi OMATIQ.',
        ],
    },
    {
        id: 'definisi',
        title: 'Definisi',
        items: [
            'Penyelenggara adalah Laznas Yatim Mandiri beserta panitia OMATIQ yang ditunjuk secara resmi.',
            'Peserta adalah anak yatim, dhuafa, dan pelajar yang terdaftar serta telah diverifikasi pada sistem OMATIQ.',
            'Pendamping adalah guru, mentor, atau orang tua/wali yang bertanggung jawab mendampingi peserta selama acara.',
            'Sistem OMATIQ adalah situs web dan aplikasi resmi yang digunakan untuk pendaftaran, verifikasi, dan operasional acara.',
        ],
    },
    {
        id: 'persyaratan-peserta',
        title: 'Persyaratan Peserta',
        items: [
            'Jenjang pendidikan minimal sekolah dasar dan masih aktif belajar pada tahun penyelenggaraan berjalan.',
            'Satu NIK hanya dapat terdaftar pada satu cabang olimpiade dalam satu tahun penyelenggaraan.',
            'Data NIK, nama, tanggal lahir, dan nama sekolah wajib sesuai dengan dokumen resmi seperti kartu pelajar atau kartu keluarga.',
            'Peserta jalur umum mendaftar melalui halaman pendaftaran publik, sedangkan peserta jalur binaan dan nasional diverifikasi oleh panitia melalui sistem.',
            'Peserta wajib mengikuti seluruh tahapan yang tertera pada jadwal olimpiade, termasuk try out dan babak penyisihan.',
        ],
    },
    {
        id: 'pendaftaran',
        title: 'Pendaftaran dan Verifikasi',
        paragraphs: [
            'Pendaftaran hanya dianggap sah apabila data terisi lengkap, berkas telah diunggah, dan pembayaran (apabila berlaku) telah diverifikasi oleh panitia. Panitia berhak menolak atau meminta perbaikan berkas yang tidak sesuai.',
            'Peserta wajib memantau nomor pendaftaran dan status verifikasi pada sistem OMATIQ. Panitia tidak bertanggung jawab atas kerugian akibat data kontak yang salah atau tidak aktif.',
        ],
        note: 'Simpan nomor pendaftaran dan kartu peserta dengan baik. Kartu peserta diperlukan untuk mengikuti seluruh rangkaian acara, termasuk check-in gate, konsumsi, dan pengambilan hadiah.',
    },
    {
        id: 'biaya',
        title: 'Biaya Pendaftaran',
        paragraphs: [
            'Biaya pendaftaran yang telah dibayarkan tidak dapat dikembalikan, kecuali terjadi pembatalan acara secara resmi oleh penyelenggara atau kesalahan sistem yang terverifikasi oleh panitia.',
            'Peserta jalur binaan bebas biaya pendaftaran sesuai ketentuan program Yatim Mandiri. Biaya akomodasi, transportasi, dan konsumsi peserta yang ditanggung penyelenggara diinformasikan melalui kanal resmi.',
        ],
    },
    {
        id: 'cabang-lomba',
        title: 'Cabang Lomba dan Penjurian',
        items: [
            "Cabang olimpiade pada tahap awal meliputi Olimpiade Al-Qur'an dan Olimpiade Matematika. Penyelenggara dapat menambah cabang pada penyelenggaraan berikutnya.",
            'Soal, mekanisme seleksi, dan komposisi juri merupakan keputusan penyelenggara dan bersifat final.',
            'Peserta wajib menjunjung sportivitas. Kecurangan, plagiarisme, penggunaan alat bantu terlarang, atau kerja sama yang tidak sah berakibat pada diskualifikasi peserta.',
            'Pengumuman hasil resmi hanya melalui kanal resmi OMATIQ. Peserta dapat menyampaikan keberatan terhadap hasil dalam waktu maksimal tiga hari setelah pengumuman.',
        ],
    },
    {
        id: 'kualifikasi-nasional',
        title: 'Kualifikasi dan Final Nasional',
        paragraphs: [
            'Peserta yang lolos akan ditetapkan sebagai peserta nasional oleh panitia dan mendapat pendamping. Keputusan kualifikasi nasional merupakan kewenangan penuh penyelenggara.',
            'Peserta yang telah dikualifikasi wajib mengikuti seluruh rangkaian final nasional. Ketidakhadiran tanpa pemberitahuan dapat membatalkan hak peserta, kecuali terdapat kondisi force majeure yang terbukti.',
        ],
    },
    {
        id: 'kewajiban-peserta-nasional',
        title: 'Kewajiban Peserta Nasional dan Pendamping',
        items: [
            'Mengikuti seluruh rangkaian acara dari awal hingga selesai sesuai jadwal panitia.',
            'Menjaga nama baik peserta, keluarga, dan daerah asal selama acara berlangsung.',
            'Menjaga ketertiban, kebersihan, dan fasilitas yang disediakan penyelenggara.',
            'Memperhatikan kode etik keamanan, termasuk larangan membawa barang terlarang, senjata, atau zat berbahaya.',
            'Pendamping bertanggung jawab atas pendampingan peserta serta koordinasi dengan panitia selama acara.',
        ],
    },
    {
        id: 'penjemputan',
        title: 'Penjemputan dan Pengambilan Peserta',
        paragraphs: [
            'Peserta hanya dapat dijemput oleh pendamping yang terdaftar dan telah diverifikasi. Panitia mencatat identitas, jam pengambilan, dan identitas penjemput melalui sistem OMATIQ.',
            'Penyelenggara tidak menyerahkan peserta kepada pihak lain di luar pendamping terdaftar, kecuali terdapat pendelegasian tertulis yang diverifikasi oleh panitia.',
        ],
    },
    {
        id: 'hadiah',
        title: 'Hadiah dan Pembinaan',
        paragraphs: [
            'Hadiah, beasiswa, atau pembinaan diberikan kepada peserta sesuai kategori dan ketentuan yang diumumkan. Pemberian hadiah dapat memerlukan validasi identitas dan rekening yang sah.',
            'Status pajak atas hadiah kompetisi mengikuti peraturan perpajakan yang berlaku. Apabila diwajibkan, penyelenggara dapat meminta data tambahan untuk keperluan pelaporan.',
        ],
    },
    {
        id: 'dokumentasi-publikasi',
        title: 'Dokumentasi dan Publikasi',
        paragraphs: [
            'Penyelenggara mendokumentasikan acara dan berhak menggunakan dokumentasi tersebut untuk publikasi, laporan, dan promosi program dengan tetap memperhatikan Kebijakan Privasi.',
            'Orang tua/wali dapat mengajukan keberatan tertulis atas publikasi yang memuat wajah anak melalui kanal kontak resmi.',
        ],
    },
    {
        id: 'penggunaan-situs',
        title: 'Penggunaan Situs dan Hak Cipta',
        items: [
            'Materi OMATIQ seperti logo, nama, soal, dan materi publikasi dilindungi hak cipta Yatim Mandiri.',
            'Dilarang menggunakan materi OMATIQ untuk kepentingan komersial tanpa izin tertulis dari penyelenggara.',
            'Setiap upaya manipulasi sistem, penyalahgunaan akun, atau tindakan yang merugikan peserta lain dapat diproses sesuai hukum yang berlaku.',
        ],
    },
    {
        id: 'pembatalan',
        title: 'Pembatalan dan Perubahan Acara',
        paragraphs: [
            'Penyelenggara berhak membatalkan atau mengubah jadwal, lokasi, dan mekanisme acara akibat kondisi force majeure seperti bencana alam, kebijakan pemerintah, atau keadaan darurat lainnya.',
            'Perubahan jadwal akan diinformasikan melalui kanal resmi OMATIQ secepat mungkin. Peserta wajib memantau informasi terbaru.',
        ],
    },
    {
        id: 'batasan-tanggung-jawab',
        title: 'Batasan Tanggung Jawab',
        paragraphs: [
            'Penyelenggara berupaya menyediakan layanan terbaik, termasuk standar keamanan dan kenyamanan peserta. Namun penyelenggara tidak bertanggung jawab atas kerugian yang timbul akibat kelalaian peserta, ketidaksesuaian data yang diberikan, atau keadaan yang berada di luar kendali penyelenggara.',
        ],
    },
    {
        id: 'hukum',
        title: 'Hukum yang Berlaku dan Sengketa',
        paragraphs: [
            'Syarat dan Ketentuan ini diatur dan ditafsirkan berdasarkan hukum Republik Indonesia. Setiap sengketa diselesaikan secara musyawarah untuk mufakat, dan apabila tidak tercapai kesepakatan akan diselesaikan melalui jalur hukum yang berlaku di wilayah Republik Indonesia.',
        ],
    },
    {
        id: 'kontak-omatiq',
        title: 'Kontak Penyelenggara',
        paragraphs: [
            'Laznas Yatim Mandiri - Divisi OMATIQ, Jalan Raya Jambangan 70, Surabaya, Jawa Timur, Indonesia. Email: info@yatimmandiri.org. Telepon: (031) 8283 488.',
        ],
    },
];

export default function TermsConditionsPage() {
    return (
        <LegalPageShell
            eyebrow="Syarat & Ketentuan"
            title="Aturan main sebelum bertanding di OMATIQ"
            description="Ketentuan pendaftaran, verifikasi berkas, kewajiban peserta nasional, penjemputan, pembatalan acara, dan hadiah OMATIQ."
            updatedAt={UPDATED_AT}
            icon={Scale}
            sections={sections}
        />
    );
}
