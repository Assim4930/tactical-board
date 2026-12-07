<x-layouts.guest title="Sign in" heading="Sign in" subheading="Welcome back. Your boards are waiting.">
    <form method="POST" action="{{ route('login') }}" class="space-y-5" novalidate>
        @csrf
        <div>
            <label for="email" class="field-label">Email</label>
            <input id="email" name="email" type="email" value="{{ old('email') }}" required autofocus autocomplete="username" class="input">
            @error('email')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
        </div>
        <div>
            <label for="password" class="field-label">Password</label>
            <input id="password" name="password" type="password" required autocomplete="current-password" class="input">
            @error('password')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
        </div>
        <label class="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="remember" class="checkbox"> Keep me signed in
        </label>
        <button class="btn btn-primary w-full">Sign in</button>
    </form>
    <p class="mt-8 text-sm text-graphite">No account yet? <a href="{{ route('register') }}" class="font-semibold text-ink hover:underline">Create one</a></p>
</x-layouts.guest>
