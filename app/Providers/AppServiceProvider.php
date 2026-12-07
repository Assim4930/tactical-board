<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Password::defaults(fn () => Password::min(8));

        $byUser = fn (Request $request) => $request->user()?->id ?: $request->ip();

        RateLimiter::for('register', fn (Request $request) => Limit::perMinute(6)->by($request->ip()));
        RateLimiter::for('board-create', fn (Request $request) => Limit::perMinute(30)->by($byUser($request)));
        RateLimiter::for('board-save', fn (Request $request) => Limit::perMinute(120)->by($byUser($request)));
        RateLimiter::for('board-share', fn (Request $request) => Limit::perMinute(20)->by($byUser($request)));
        RateLimiter::for('shared-view', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));
    }
}
