<?php

namespace App\Services\Company;

use App\Models\Company\EventCheckInLog;
use App\Settings\VerificationSettings;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class VerificationCheckpointService
{
    private const LOCK_KEY = 'verification_checkpoints_lock';

    /**
     * Daftar Pos/Gate kustom yang tersimpan di server.
     *
     * @return array<int, array{key: string, label: string}>
     */
    public function customCheckpoints(): array
    {
        $raw = $this->readSettingsProperty('custom_checkpoints');

        return collect($raw)
            ->filter(fn ($checkpoint) => is_array($checkpoint)
                && isset($checkpoint['key'], $checkpoint['label'])
                && is_string($checkpoint['key'])
                && is_string($checkpoint['label']))
            ->map(fn (array $checkpoint) => [
                'key' => $checkpoint['key'],
                'label' => $checkpoint['label'],
            ])
            ->values()
            ->all();
    }

    /**
     * Daftar key Pos/Gate bawaan yang telah dihapus oleh Administrator.
     *
     * @return array<int, string>
     */
    public function deletedDefaultCheckpoints(): array
    {
        return collect($this->readSettingsProperty('deleted_default_checkpoints'))
            ->filter(fn ($key) => is_string($key) && $key !== '')
            ->values()
            ->all();
    }

    /**
     * Peta key => label bersih untuk seluruh Pos/Gate aktif.
     *
     * @return array<string, string>
     */
    public function allMap(): array
    {
        $deletedDefaults = array_flip($this->deletedDefaultCheckpoints());
        $map = [];

        foreach (EventCheckInLog::CHECKPOINT_OPTIONS as $key => $label) {
            if (! isset($deletedDefaults[$key])) {
                $map[$key] = $label;
            }
        }

        foreach ($this->customCheckpoints() as $custom) {
            if (! array_key_exists($custom['key'], $map)) {
                $map[$custom['key']] = $custom['label'];
            }
        }

        return $map;
    }

    /**
     * Daftar seluruh Pos/Gate aktif yang sudah terurut dinamis (1..N).
     *
     * @return array<int, array{key: string, label: string, order: int, is_custom: bool}>
     */
    public function ordered(): array
    {
        $deletedDefaults = array_flip($this->deletedDefaultCheckpoints());
        $officialKeys = [];
        $entriesByKey = [];

        foreach (EventCheckInLog::CHECKPOINT_OPTIONS as $key => $label) {
            if (isset($deletedDefaults[$key])) {
                continue;
            }
            $officialKeys[] = $key;
            $entriesByKey[$key] = [
                'key' => $key,
                'label' => $label,
                'is_custom' => false,
            ];
        }

        $customList = $this->customCheckpoints();
        foreach ($customList as $custom) {
            if (! isset($entriesByKey[$custom['key']])) {
                $entriesByKey[$custom['key']] = [
                    'key' => $custom['key'],
                    'label' => $custom['label'],
                    'is_custom' => true,
                ];
            }
        }

        $savedOrder = $this->readSettingsProperty('checkpoint_order');
        $orderedKeys = [];
        $seen = [];

        foreach ($savedOrder as $key) {
            if (! is_string($key) || ! isset($entriesByKey[$key]) || isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $orderedKeys[] = $key;
        }

        // Fallback aman: pos resmi atau kustom yang belum ada di checkpoint_order tetap muncul di bagian akhir.
        foreach (array_merge($officialKeys, array_column($customList, 'key')) as $key) {
            if (! isset($entriesByKey[$key]) || isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $orderedKeys[] = $key;
        }

        $result = [];
        foreach ($orderedKeys as $index => $key) {
            $entry = $entriesByKey[$key];
            $result[] = [
                'key' => $entry['key'],
                'label' => $entry['label'],
                'order' => $index + 1,
                'is_custom' => $entry['is_custom'],
            ];
        }

        return $result;
    }

    /**
     * Peta key => label bersih sesuai urutan aktif (untuk backward compatibility).
     *
     * @return array<string, string>
     */
    public function orderedMap(): array
    {
        $map = [];
        foreach ($this->ordered() as $item) {
            $map[$item['key']] = $item['label'];
        }

        return $map;
    }

    /**
     * Apakah Administrator sudah menyimpan urutan kustom (di luar default).
     */
    public function hasCustomOrder(): bool
    {
        return ! empty($this->readSettingsProperty('checkpoint_order'));
    }

    /**
     * Resolve Pos/Gate default (urutan #1 saat ini).
     *
     * @return array{key: string, label: string, order: int, is_custom: bool}
     */
    public function defaultCheckpoint(): array
    {
        $ordered = $this->ordered();

        return $ordered[0] ?? [
            'key' => 'penginapan',
            'label' => EventCheckInLog::CHECKPOINT_OPTIONS['penginapan'] ?? 'Penginapan / Asrama',
            'order' => 1,
            'is_custom' => false,
        ];
    }

    /**
     * Resolve label bersih (tanpa prefix nomor urut) dari key pos.
     *
     * Label yang dikirim klien tetap dipakai bila ada (setelah prefix nomor
     * dibuang) agar label kontekstual yang sah tidak tertimpa; peta server
     * menjadi cadangan ketika label tidak dikirim.
     */
    public function resolveCleanLabel(string $checkpointKey, ?string $fallbackLabel = null): string
    {
        $strippedFallback = $this->stripOrderPrefix((string) $fallbackLabel);
        if ($strippedFallback !== '') {
            return mb_substr($strippedFallback, 0, 100);
        }

        $all = $this->allMap();
        if (isset($all[$checkpointKey])) {
            return mb_substr(trim($all[$checkpointKey]), 0, 100);
        }

        return mb_substr($this->defaultCheckpoint()['label'], 0, 100);
    }

    /**
     * Simpan satu atau beberapa Pos/Gate kustom ke settings.
     *
     * @param  array<int, array{key?: ?string, label?: ?string}>  $entries
     * @return array<int, string>
     */
    public function storeCustomCheckpoints(array $entries, ?int $userId): array
    {
        return Cache::lock(self::LOCK_KEY, 10)->block(5, function () use ($entries, $userId): array {
            $settings = app(VerificationSettings::class);
            $checkpoints = collect($settings->custom_checkpoints ?? [])
                ->filter(fn ($checkpoint) => is_array($checkpoint) && isset($checkpoint['key'], $checkpoint['label']))
                ->keyBy('key')
                ->all();

            $savedKeys = [];

            foreach ($entries as $entry) {
                $name = $this->normalizeCustomCheckpointName((string) ($entry['label'] ?? ''));

                if ($name === '') {
                    continue;
                }

                $key = (string) ($entry['key'] ?? '');

                if (! preg_match('/^custom_[a-z0-9_]+$/', $key)) {
                    $key = 'custom_'.(Str::slug($name, '_') ?: Str::lower(Str::random(6)));
                }

                $key = mb_substr($key, 0, 50);

                $checkpoints[$key] = [
                    'key' => $key,
                    'label' => '📍 '.$name,
                ];
                $savedKeys[] = $key;
            }

            if ($savedKeys === []) {
                return [];
            }

            $settings->custom_checkpoints = array_slice(array_values($checkpoints), 0, 30);

            if (! empty($settings->checkpoint_order)) {
                $order = array_values(array_unique(array_merge($settings->checkpoint_order, $savedKeys)));
                $settings->checkpoint_order = $order;
            }

            $settings->save();

            activity('verification-checkpoint')
                ->event('created')
                ->withProperties([
                    'keys' => $savedKeys,
                    'checkpoints' => $settings->custom_checkpoints,
                    'user_id' => $userId,
                ])
                ->log('Tambah Pos/Gate kustom verifikasi');

            return $savedKeys;
        });
    }

    /**
     * Hapus satu Pos/Gate aktif (baik bawaan maupun tambahan) dan bersihkan dari urutan.
     *
     * @return array{status: 'deleted'|'not_found'|'last_remaining', removed: ?array{key: string, label: string}}
     */
    public function deleteCheckpoint(string $key, ?int $userId): array
    {
        return Cache::lock(self::LOCK_KEY, 10)->block(5, function () use ($key, $userId): array {
            $activeMap = $this->allMap();

            if (! isset($activeMap[$key])) {
                return ['status' => 'not_found', 'removed' => null];
            }

            if (count($activeMap) <= 1) {
                return ['status' => 'last_remaining', 'removed' => null];
            }

            $settings = app(VerificationSettings::class);
            $checkpoints = collect($settings->custom_checkpoints ?? [])
                ->filter(fn ($checkpoint) => is_array($checkpoint) && isset($checkpoint['key'], $checkpoint['label']))
                ->keyBy('key');

            $removed = [
                'key' => $key,
                'label' => $activeMap[$key],
            ];

            if ($checkpoints->has($key)) {
                $removed = $checkpoints->pull($key);
                $settings->custom_checkpoints = array_values($checkpoints->all());
            } elseif (array_key_exists($key, EventCheckInLog::CHECKPOINT_OPTIONS)) {
                $deletedDefaults = collect($settings->deleted_default_checkpoints ?? [])
                    ->filter(fn ($item) => is_string($item) && $item !== '')
                    ->push($key)
                    ->unique()
                    ->values()
                    ->all();
                $settings->deleted_default_checkpoints = $deletedDefaults;
            }

            $settings->checkpoint_order = array_values(array_filter(
                $settings->checkpoint_order ?? [],
                fn ($item) => is_string($item) && $item !== $key
            ));
            $settings->save();

            activity('verification-checkpoint')
                ->event('deleted')
                ->withProperties([
                    'key' => $key,
                    'checkpoint' => $removed,
                    'user_id' => $userId,
                ])
                ->log('Hapus Pos/Gate verifikasi');

            return ['status' => 'deleted', 'removed' => $removed];
        });
    }

    /**
     * Backward-compatible wrapper untuk penghapusan Pos/Gate.
     *
     * @return array{key: string, label: string}|null
     */
    public function deleteCustomCheckpoint(string $key, ?int $userId): ?array
    {
        $result = $this->deleteCheckpoint($key, $userId);

        return $result['status'] === 'deleted' ? $result['removed'] : null;
    }

    /**
     * Simpan urutan baru Pos/Gate (gabungan Pos Resmi + Pos Kustom) dengan defensive merge.
     *
     * @param  array<int, string>  $requestedKeys
     * @return array<int, string>
     */
    public function reorder(array $requestedKeys, ?int $userId): array
    {
        return Cache::lock(self::LOCK_KEY, 10)->block(5, function () use ($requestedKeys, $userId): array {
            $settings = app(VerificationSettings::class);
            $oldOrder = array_column($this->ordered(), 'key');
            $validMap = $this->allMap();

            $merged = [];
            $seen = [];

            foreach ($requestedKeys as $key) {
                if (! is_string($key) || ! isset($validMap[$key]) || isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;
                $merged[] = $key;
            }

            // Pertahankan key valid lain (mis. pos baru yang dibuat bersamaan oleh admin lain).
            foreach (array_keys($validMap) as $key) {
                if (! isset($seen[$key])) {
                    $seen[$key] = true;
                    $merged[] = $key;
                }
            }

            $settings->checkpoint_order = $merged;
            $settings->save();

            activity('verification-checkpoint')
                ->event('reordered')
                ->withProperties([
                    'old_order' => $oldOrder,
                    'new_order' => $merged,
                    'user_id' => $userId,
                ])
                ->log('Ubah urutan Pos/Gate verifikasi');

            return $merged;
        });
    }

    /**
     * Kembalikan urutan Pos/Gate ke urutan default (Pos Resmi berurutan, lalu Pos Kustom).
     *
     * @return array<int, string>
     */
    public function resetOrder(?int $userId): array
    {
        return Cache::lock(self::LOCK_KEY, 10)->block(5, function () use ($userId): array {
            $settings = app(VerificationSettings::class);
            $oldOrder = array_column($this->ordered(), 'key');

            $settings->checkpoint_order = [];
            $settings->save();

            $newOrder = array_column($this->ordered(), 'key');

            activity('verification-checkpoint')
                ->event('order_reset')
                ->withProperties([
                    'old_order' => $oldOrder,
                    'new_order' => $newOrder,
                    'user_id' => $userId,
                ])
                ->log('Reset urutan Pos/Gate verifikasi ke default');

            return $newOrder;
        });
    }

    public function normalizeCustomCheckpointName(string $raw): string
    {
        $name = preg_replace('/^[^\p{L}\p{N}]+/u', '', trim($raw)) ?? trim($raw);
        $name = trim($name);

        return mb_substr($name, 0, 60);
    }

    private function stripOrderPrefix(string $label): string
    {
        return trim((string) preg_replace('/^\d+\.\s+/', '', trim($label)));
    }

    /**
     * @return array<int, mixed>
     */
    private function readSettingsProperty(string $property): array
    {
        try {
            $value = app(VerificationSettings::class)->{$property} ?? [];

            return is_array($value) ? $value : [];
        } catch (\Throwable) {
            try {
                $payload = DB::table('settings')
                    ->where('group', 'verification')
                    ->where('name', $property)
                    ->value('payload');

                if (is_string($payload)) {
                    $decoded = json_decode($payload, true);

                    return is_array($decoded) ? $decoded : [];
                }
            } catch (\Throwable) {
                // Abaikan bila tabel settings belum tersedia.
            }

            return [];
        }
    }
}
