import { confirmAction } from '@/utils/sweetalert';

/**
 * Submit selected row IDs via POST in a new tab to open the bulk ID card
 * download and multi-page A4 print sheet view.
 */
export async function submitBulkCardDownload(
    url: string,
    selectedRows: Array<{ id?: number | string }>,
    entityLabel: string,
): Promise<void> {
    const ids = Array.from(
        new Set(
            selectedRows
                .map((row) => row?.id)
                .filter(
                    (id): id is number | string =>
                        id !== undefined && id !== null && id !== '',
                ),
        ),
    );

    if (ids.length === 0) {
        return;
    }

    if (ids.length > 50) {
        const confirmed = await confirmAction({
            title: `Download ${ids.length} ID Card ${entityLabel}?`,
            text: `Anda memilih ${ids.length} ${entityLabel}. Halaman unduh/cetak A4 massal akan dibuka di tab baru.`,
            icon: 'info',
            confirmButtonText: `Ya, Buka ${ids.length} ID Card`,
            cancelButtonText: 'Batal',
        });

        if (!confirmed) {
            return;
        }
    }

    const csrfToken =
        document
            .querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.getAttribute('content') ?? '';

    const form = document.createElement('form');
    form.method = 'POST';
    form.action = url;
    form.target = '_blank';
    form.style.display = 'none';

    if (csrfToken) {
        const tokenInput = document.createElement('input');
        tokenInput.type = 'hidden';
        tokenInput.name = '_token';
        tokenInput.value = csrfToken;
        form.appendChild(tokenInput);
    }

    ids.forEach((id) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = 'ids[]';
        input.value = String(id);
        form.appendChild(input);
    });

    document.body.appendChild(form);
    form.submit();
    document.body.removeChild(form);
}
