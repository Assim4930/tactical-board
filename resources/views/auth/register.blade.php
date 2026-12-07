<x-layouts.guest title="Create account" heading="Create account" subheading="Free to use. Your boards stay private until you share them.">
    <form method="POST" action="{{ route('register') }}" class="space-y-5" novalidate>
        @csrf
        <div>
            <label for="name" class="field-label">Name</label>
            <input id="name" name="name" type="text" value="{{ old('name') }}" required autofocus autocomplete="name" class="input">
            @error('name')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
        </div>
        <div>
            <label for="email" class="field-label">Email</label>
            <input id="email" name="email" type="email" value="{{ old('email') }}" required autocomplete="username" class="input">
            @error('email')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
        </div>
        <div>
            <label for="password" class="field-label">Password</label>
            <input id="password" name="password" type="password" required autocomplete="new-password" class="input">
            @error('password')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
        </div>
        <div>
            <label for="password_confirmation" class="field-label">Confirm password</label>
            <input id="password_confirmation" name="password_confirmation" type="password" required autocomplete="new-password" class="input">
        </div>
        <button class="btn btn-primary w-full">Create account</button>
    </form>
    <p class="mt-8 text-sm text-graphite">Already registered? <a href="{{ route('login') }}" class="font-semibold text-ink hover:underline">Sign in</a></p>
</x-layouts.guest>
