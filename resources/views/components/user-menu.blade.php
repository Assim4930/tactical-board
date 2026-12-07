@php($user = auth()->user())
<div class="relative" x-data="{ open: false }" @keydown.escape.window="open = false" @click.outside="open = false">
    <button type="button" @click="open = !open" :aria-expanded="open" class="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 text-sm text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink" aria-haspopup="menu">
        <span class="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-ink text-xs font-semibold text-ink uppercase">{{ mb_substr($user->name, 0, 1) }}</span>
        <span class="hidden max-w-32 truncate font-medium md:inline">{{ $user->name }}</span>
        <x-icon name="chevron-down" class="h-4 w-4" />
    </button>
    <div x-cloak x-show="open" x-transition.opacity.duration.120ms role="menu" class="panel absolute right-0 z-50 mt-2 w-60 overflow-hidden">
        <div class="border-b border-rule px-4 py-3">
            <p class="truncate text-sm font-semibold text-ink">{{ $user->name }}</p>
            <p class="truncate text-xs text-graphite">{{ $user->email }}</p>
        </div>
        <div class="p-1.5">
            <a href="{{ route('boards.index') }}" class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink-soft hover:bg-ink/5" role="menuitem"><x-icon name="grid" class="h-4 w-4" /> My boards</a>
            <a href="{{ route('profile.edit') }}" class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink-soft hover:bg-ink/5" role="menuitem"><x-icon name="user" class="h-4 w-4" /> Profile</a>
            <form method="POST" action="{{ route('logout') }}">
                @csrf
                <button class="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink-soft hover:bg-ink/5" role="menuitem"><x-icon name="logout" class="h-4 w-4" /> Sign out</button>
            </form>
        </div>
    </div>
</div>
