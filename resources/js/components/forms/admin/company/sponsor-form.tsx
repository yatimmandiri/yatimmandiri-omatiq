import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import sponsors from '@/routes/admin/companies/sponsors';
import { router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useState } from 'react';

export type SponsorRecord = {
    id: number;
    name: string;
    logo?: string | null;
    logo_url?: string | null;
    website_url?: string | null;
    sort_order: number;
    status: boolean;
};

export function SponsorForm({ dataId }: { dataId?: number }) {
    const { sponsor } = usePage<{ sponsor?: SponsorRecord }>().props;
    const [previewUrl, setPreviewUrl] = useState<string | null>(
        sponsor?.logo_url ?? null,
    );

    const form = useForm<{
        name: string;
        logo: File | null;
        website_url: string;
        sort_order: number;
        status: boolean;
    }>({
        name: sponsor?.name ?? '',
        logo: null,
        website_url: sponsor?.website_url ?? '',
        sort_order: sponsor?.sort_order ?? 0,
        status: sponsor?.status ?? true,
    });

    useEffect(() => {
        if (!form.data.logo) {
            setPreviewUrl(sponsor?.logo_url ?? null);

            return;
        }

        const objectUrl = URL.createObjectURL(form.data.logo);
        setPreviewUrl(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [form.data.logo, sponsor?.logo_url]);

    form.transform((data) => ({
        ...data,
        ...(dataId ? { _method: 'put' } : {}),
        status: data.status ? 1 : 0,
    }));

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.post(dataId ? sponsors.update(dataId).url : sponsors.store().url, {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const error = (name: keyof typeof form.errors) =>
        form.errors[name] ? (
            <p className="text-sm font-medium text-destructive">
                {form.errors[name]}
            </p>
        ) : null;

    return (
        <form onSubmit={submit} className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold">
                        {dataId ? 'Edit' : 'Tambah'} Sponsor
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Kelola logo mitra &amp; sponsor yang tampil pada halaman
                        depan.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={form.processing}
                        onClick={() => router.visit(sponsors.index().url)}
                    >
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Kembali
                    </Button>
                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Save className="mr-2 h-4 w-4" />
                        )}
                        {form.processing ? 'Menyimpan...' : 'Simpan'}
                    </Button>
                </div>
            </div>

            <Card className="space-y-5 p-5">
                <h2 className="text-lg font-semibold">Informasi Sponsor</h2>
                <div className="grid gap-5 md:grid-cols-2">
                    <Field label="Nama Sponsor / Mitra" error={error('name')}>
                        <Input
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            placeholder="Contoh: Bankaltimtara"
                            required
                        />
                    </Field>
                    <Field label="Urutan Tampil" error={error('sort_order')}>
                        <Input
                            type="number"
                            min={0}
                            value={form.data.sort_order}
                            onChange={(e) =>
                                form.setData(
                                    'sort_order',
                                    Number(e.target.value),
                                )
                            }
                        />
                    </Field>
                </div>
                <Field
                    label="URL Website (Opsional)"
                    error={error('website_url')}
                >
                    <Input
                        type="url"
                        value={form.data.website_url}
                        onChange={(e) =>
                            form.setData('website_url', e.target.value)
                        }
                        placeholder="https://example.com"
                    />
                </Field>
            </Card>

            <Card className="space-y-5 p-5">
                <h2 className="text-lg font-semibold">Logo &amp; Publikasi</h2>
                <div className="max-w-xl">
                    <Field
                        label={
                            dataId
                                ? 'Ganti Logo (Opsional)'
                                : 'Upload Logo Sponsor'
                        }
                        error={error('logo')}
                    >
                        <Input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            required={!dataId}
                            onChange={(e) =>
                                form.setData(
                                    'logo',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                        />
                        <p className="text-xs text-muted-foreground">
                            Format JPG, PNG, atau WebP (maks. 5 MB). Disarankan
                            PNG/WebP berlatar transparan.
                        </p>
                    </Field>
                </div>

                {previewUrl && (
                    <div className="inline-flex rounded-xl border bg-white p-4">
                        <img
                            src={previewUrl}
                            alt={form.data.name || 'Preview logo sponsor'}
                            className="max-h-24 w-auto max-w-xs object-contain"
                        />
                    </div>
                )}

                <div className="flex items-center justify-between rounded-md border p-4">
                    <div>
                        <Label htmlFor="sponsor-status">Status Aktif</Label>
                        <p className="text-xs text-muted-foreground">
                            Sponsor aktif akan ditampilkan di section Mitra
                            &amp; Kerjasama pada homepage.
                        </p>
                    </div>
                    <Switch
                        id="sponsor-status"
                        checked={form.data.status}
                        onCheckedChange={(checked) =>
                            form.setData('status', checked)
                        }
                    />
                </div>
            </Card>
        </form>
    );
}

const Field = ({
    label,
    error,
    children,
}: {
    label: string;
    error: ReactNode;
    children: ReactNode;
}) => (
    <div className="space-y-2">
        <Label>{label}</Label>
        {children}
        {error}
    </div>
);
