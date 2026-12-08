<?php

use App\Http\Middleware\AdminMiddleware;
use App\Http\Middleware\EnsureTeacherProfileCompleted;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\MaintenanceMode;
use App\Http\Middleware\RedirectIfAuthenticated;
use App\Http\Middleware\UserMiddleware;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            MaintenanceMode::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->alias([
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
            'auth.user' => UserMiddleware::class,
            'auth.admin' => AdminMiddleware::class,
            'guru.profile.completed' => EnsureTeacherProfileCompleted::class,
            'teacher.profile.completed' => EnsureTeacherProfileCompleted::class,
            'guest' => RedirectIfAuthenticated::class,
            'guest.redirect' => RedirectIfAuthenticated::class,
        ]);

        Authenticate::redirectUsing(function ($request) {
            if ($request->is('guru/*') || $request->is('admin/guru/*')) {
                return route('guru.login');
            }
            if ($request->is('admin/*')) {
                return route('login');
            }

            return route('login');
        });

        // Guest yang coba akses area terproteksi diarahkan ke login sesuai area (bukan ke home)
        $middleware->redirectGuestsTo(function (Request $request) {
            if ($request->is('admin') || $request->is('admin/*')) {
                return route('admin.login');
            }
            if ($request->is('teacher') || $request->is('teacher/*') || $request->is('guru') || $request->is('guru/*')) {
                return route('teacher.login');
            }
            if ($request->is('student') || $request->is('student/*')) {
                return route('student.login');
            }

            return route('login');
        });

        // User yang sudah login akses halaman guest (login) diarahkan ke dashboard sesuai role
        $middleware->redirectUsersTo(function (Request $request) {
            $user = $request->user();
            if ($user?->hasRole('Teacher')) {
                return route('teacher.dashboard');
            }
            if ($user?->hasRole('Participant')) {
                return route('student.dashboard');
            }
            if ($user?->hasRole('Driver') && ! $user->hasAnyRole(['Administrators', 'Cabang', 'Keuangan'])) {
                return route('pickup.portal');
            }

            return route('admin.dashboard');
        });
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
