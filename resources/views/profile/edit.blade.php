<x-layouts.app title="Profile">
    <div class="mx-auto max-w-2xl">
        <p class="eyebrow">Account</p>
        <h1 class="mt-2 font-display text-4xl font-medium tracking-tight text-ink">Profile</h1>
        <p class="mt-2 text-sm text-graphite">{{ $boardCount }} {{ Str::plural('board', $boardCount) }} · member since {{ $user->created_at->format('M Y') }}</p>

        <section class="panel mt-8 p-6">
            <h2 class="text-base font-semibold text-ink">Details</h2>
            <form method="POST" action="{{ route('profile.update') }}" class="mt-5 space-y-5">
                @csrf @method('PUT')
                <div>
                    <label for="name" class="field-label">Name</label>
                    <input id="name" name="name" value="{{ old('name', $user->name) }}" required class="input">
                    @error('name')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
                </div>
                <div>
                    <label for="email" class="field-label">Email</label>
                    <input id="email" name="email" type="email" value="{{ old('email', $user->email) }}" required class="input">
                    @error('email')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
                </div>
                <button class="btn btn-primary">Save details</button>
            </form>
        </section>

        <section class="panel mt-6 p-6">
            <h2 class="text-base font-semibold text-ink">Change password</h2>
            <form method="POST" action="{{ route('profile.password') }}" class="mt-5 space-y-5">
                @csrf @method('PUT')
                <div>
                    <label for="current_password" class="field-label">Current password</label>
                    <input id="current_password" name="current_password" type="password" autocomplete="current-password" class="input">
                    @error('current_password', 'password')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
                </div>
                <div class="grid gap-5 sm:grid-cols-2">
                    <div>
                        <label for="password" class="field-label">New password</label>
                        <input id="password" name="password" type="password" autocomplete="new-password" class="input">
                        @error('password', 'password')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
                    </div>
                    <div>
                        <label for="password_confirmation" class="field-label">Confirm</label>
                        <input id="password_confirmation" name="password_confirmation" type="password" autocomplete="new-password" class="input">
                    </div>
                </div>
                <button class="btn btn-outline">Update password</button>
            </form>
        </section>
    </div>
</x-layouts.app>
