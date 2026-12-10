<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Tanggal Mulai Acara
    |--------------------------------------------------------------------------
    |
    | Satu-satunya sumber hari agenda acara (1-4) untuk terminal verifikasi.
    | Jika kosong, server memakai jadwal olimpiade aktif paling awal.
    |
    */

    'event_start_date' => env('OMATIQ_EVENT_START_DATE'),

    /*
    |--------------------------------------------------------------------------
    | Angka Kumulatif Beranda
    |--------------------------------------------------------------------------
    |
    | Capaian kumulatif Yatim Mandiri yang tidak bersumber dari database
    | (mis. total binaan 10 tahun). Bersifat editorial sehingga dapat
    | diperbarui lewat .env tanpa menyentuh komponen React.
    |
    */

    'milestones' => [
        'binaan_years' => (int) env('OMATIQ_BINAAN_YEARS', 10),
        'binaan_total' => (int) env('OMATIQ_BINAAN_TOTAL', 50000),
        'participant_years' => (int) env('OMATIQ_PARTICIPANT_YEARS', 11),
        'participant_total' => (int) env('OMATIQ_PARTICIPANT_TOTAL', 35000),
    ],

];
