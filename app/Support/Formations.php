<?php

namespace App\Support;

/**
 * Formation presets, read from resources/data/formations.json, the same file the
 * JavaScript engine imports, so presets are defined in exactly one place.
 */
final class Formations
{
    /** @var array<string, list<array{role: string, number: int, x: float, y: float}>>|null */
    private static ?array $presets = null;

    /**
     * @return array<string, list<array{role: string, number: int, x: float, y: float}>>
     */
    public static function presets(): array
    {
        return self::$presets ??= json_decode(
            file_get_contents(resource_path('data/formations.json')),
            true,
            flags: JSON_THROW_ON_ERROR,
        )['presets'];
    }

    public static function exists(string $name): bool
    {
        return array_key_exists($name, self::presets());
    }
}
