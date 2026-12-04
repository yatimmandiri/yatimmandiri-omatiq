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

];
