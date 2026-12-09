<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\LogoutResponse as LogoutResponseContract;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
        $this->configureLoginResponse();
        $this->configureLogoutResponse();
    }

    private function configureLoginResponse(): void
    {
        $this->app->singleton(LoginResponseContract::class, function () {
            return new class implements LoginResponseContract
            {
                public function toResponse($request)
                {
                    $user = $request->user();

                    if ($user?->hasRole('Teacher')) {
                        return redirect()->intended(route('teacher.dashboard'));
                    }

                    if ($user?->hasRole('Participant') || $user?->hasRole('Student')) {
                        return redirect()->intended(route('student.dashboard'));
                    }

                    if ($user?->hasRole('Driver') && ! $user->hasAnyRole(['Administrators', 'Cabang', 'Keuangan'])) {
                        return redirect()->intended(route('pickup.portal'));
                    }

                    if ($user?->hasRole('Verifikator') && ! $user->hasAnyRole(['Administrators', 'Cabang', 'Keuangan', 'Driver'])) {
                        return redirect()->intended(route('home.registration.verify'));
                    }

                    return redirect()->intended(route('admin.dashboard'));
                }
            };
        });
    }

    private function configureLogoutResponse(): void
    {
        $this->app->singleton(LogoutResponseContract::class, function () {
            return new class implements LogoutResponseContract
            {
                public function toResponse($request)
                {
                    $referer = $request->headers->get('referer', '');
                    $path = parse_url($referer, PHP_URL_PATH) ?? '';

                    $isTeacher = str_starts_with($path, '/teacher') || str_starts_with($path, '/guru') || str_contains($referer, 'teacher.login') || $request->session()->has('penyaluran_id') || $request->session()->has('penyaluran_token');

                    if ($isTeacher) {
                        return redirect()->route('teacher.login');
                    }

                    return redirect()->route('login');
                }
            };
        });
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'canRegister' => Features::enabled(Features::registration()),
            'status' => $request->session()->get('status'),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn () => Inertia::render('auth/register'));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });
    }
}
