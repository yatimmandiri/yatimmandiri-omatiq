<?php

namespace App\Http\Controllers\Admin\Company;

use App\Concerns\Traits\LogActivity;
use App\Concerns\Traits\UploadFiles;
use App\Http\Controllers\Controller;
use App\Http\Requests\Company\StoreSponsorRequest;
use App\Http\Requests\Company\UpdateSponsorRequest;
use App\Models\Company\Sponsor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class SponsorController extends Controller
{
    use LogActivity, UploadFiles;

    public function index(): Response
    {
        $this->authorize('viewAny', Sponsor::class);

        return Inertia::render('admin/company/sponsors/index');
    }

    public function create(): Response
    {
        $this->authorize('create', Sponsor::class);

        return Inertia::render('admin/company/sponsors/create');
    }

    public function store(StoreSponsorRequest $request): RedirectResponse
    {
        $this->authorize('create', Sponsor::class);

        $sponsor = Sponsor::create($this->payload($request));

        $this->logSuccess('create-sponsor', "Created sponsor: {$sponsor->name}", [
            'sponsor_id' => $sponsor->id,
        ]);

        return redirect()
            ->route('admin.companies.sponsors.index')
            ->with('success', 'Sponsor berhasil ditambahkan.');
    }

    public function show(Sponsor $sponsor): Response
    {
        $this->authorize('view', $sponsor);

        return Inertia::render('admin/company/sponsors/show', [
            'sponsor' => $sponsor,
        ]);
    }

    public function edit(Sponsor $sponsor): Response
    {
        $this->authorize('update', $sponsor);

        return Inertia::render('admin/company/sponsors/edit', [
            'sponsor' => $sponsor,
        ]);
    }

    public function update(UpdateSponsorRequest $request, Sponsor $sponsor): RedirectResponse
    {
        $this->authorize('update', $sponsor);

        $sponsor->update($this->payload($request, $sponsor));

        $this->logSuccess('update-sponsor', "Updated sponsor: {$sponsor->name}", [
            'sponsor_id' => $sponsor->id,
        ]);

        return redirect()
            ->route('admin.companies.sponsors.index')
            ->with('success', 'Sponsor berhasil diperbarui.');
    }

    public function destroy(Sponsor $sponsor): RedirectResponse
    {
        $this->authorize('delete', $sponsor);

        $this->deleteLogo($sponsor->logo);
        $name = $sponsor->name;
        $sponsor->delete();

        $this->logSuccess('delete-sponsor', "Deleted sponsor: {$name}");

        return redirect()
            ->route('admin.companies.sponsors.index')
            ->with('success', 'Sponsor berhasil dihapus.');
    }

    public function status(Sponsor $sponsor): RedirectResponse
    {
        $this->authorize('update', $sponsor);

        $sponsor->update(['status' => ! $sponsor->status]);

        $this->logSuccess('update-sponsor-status', "Updated sponsor status: {$sponsor->name}", [
            'sponsor_id' => $sponsor->id,
            'status' => $sponsor->status,
        ]);

        return back()->with('success', 'Status sponsor berhasil diperbarui.');
    }

    public function getData(Request $request): JsonResponse
    {
        $this->authorize('data-sponsor', Sponsor::class);

        $allowed = ['id', 'name', 'sort_order', 'status', 'created_at', 'updated_at'];
        $orderBy = in_array($request->input('orderBy'), $allowed, true)
            ? $request->input('orderBy')
            : 'sort_order';
        $direction = strtolower((string) $request->input('orderDirection')) === 'desc' ? 'desc' : 'asc';
        $perPage = min(max($request->integer('perPage', 10), 1), 100);
        $page = max($request->integer('page', 1), 1);

        $query = Sponsor::query()
            ->search($request->string('globalSearch')->toString())
            ->orderBy($orderBy, $direction)
            ->orderBy('id');

        return response()->json($query->paginate($perPage, ['*'], 'page', $page));
    }

    private function payload(StoreSponsorRequest|UpdateSponsorRequest $request, ?Sponsor $sponsor = null): array
    {
        $data = $request->safe()->except(['logo']);

        if ($request->hasFile('logo')) {
            $oldPath = $sponsor?->logo;
            $data['logo'] = $this->uploadFile(
                $oldPath && ! Str::startsWith($oldPath, ['http://', 'https://']) ? $oldPath : null,
                $request->file('logo'),
                'sponsors',
            );
        }

        $data['sort_order'] = (int) ($data['sort_order'] ?? ($sponsor?->sort_order ?? 0));
        $data['status'] = $request->has('status') ? $request->boolean('status') : true;

        return $data;
    }

    private function deleteLogo(?string $path): void
    {
        if ($path && ! Str::startsWith($path, ['http://', 'https://'])) {
            $this->deleteFile($path);
        }
    }
}
