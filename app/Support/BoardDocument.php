<?php

namespace App\Support;

use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Validates and normalizes the tactical board JSON document sent by the editor.
 *
 * The document is rebuilt key by key from a whitelist: anything not listed here is
 * dropped, so the database never stores arbitrary client data. Coordinates are
 * normalized (0-100) in full-pitch space, independent of view or orientation.
 */
final class BoardDocument
{
    public const MAX_SCENARIOS = 20;

    public const MAX_PLAYERS = 40;

    public const MAX_STEPS = 60;

    public const MAX_DRAWINGS = 150;

    public const MAX_POINTS = 400;

    public const TEAMS = ['home', 'away'];

    public const DRAWING_TYPES = ['pass', 'run', 'ball', 'defline', 'pressline', 'freehand', 'rect', 'ellipse', 'polygon'];

    private const ID_PATTERN = '/^[A-Za-z0-9_-]{1,40}$/';

    private const COLOR_PATTERN = '/^#[0-9a-fA-F]{6}$/';

    /** @var array<string, list<string>> */
    private array $errors = [];

    /**
     * @return array<string, mixed>
     */
    public static function defaultPitch(): array
    {
        return [
            'view' => 'full',
            'orientation' => 'horizontal',
            'grid' => false,
            'showNames' => true,
            'showNumbers' => true,
            'homeColor' => '#1f2a44',
            'awayColor' => '#c2412d',
        ];
    }

    /**
     * @param  array<mixed>  $input
     * @return array<string, mixed>
     *
     * @throws ValidationException
     */
    public static function sanitize(array $input): array
    {
        $validator = new self;
        $document = $validator->document($input);

        if ($validator->errors !== []) {
            throw ValidationException::withMessages($validator->errors);
        }

        return $document;
    }

    /**
     * Shape stored sequence data for output. Empty JSON objects decode to PHP arrays,
     * so positions maps are cast back to objects to keep the client contract stable.
     *
     * @param  array<mixed>  $data
     * @return array<string, mixed>
     */
    public static function normalizeSequence(array $data): array
    {
        $steps = array_map(function ($step) {
            $step = is_array($step) ? $step : [];
            $step['positions'] = (object) ($step['positions'] ?? []);
            $step['drawings'] ??= [];
            $step['ball'] ??= null;

            return $step;
        }, $data['steps'] ?? []);

        return [
            'showBall' => (bool) ($data['showBall'] ?? true),
            'players' => $data['players'] ?? [],
            'drawings' => $data['drawings'] ?? [],
            'steps' => $steps,
        ];
    }

    /**
     * Sequence data as stored in tactical_scenarios.sequence_data (no id / title).
     *
     * @param  array<string, mixed>  $scenario
     * @return array<string, mixed>
     */
    public static function sequenceData(array $scenario): array
    {
        return [
            'showBall' => $scenario['showBall'],
            'players' => $scenario['players'],
            'drawings' => $scenario['drawings'],
            'steps' => $scenario['steps'],
        ];
    }

    // ---------------------------------------------------------------------------------

    private function document(array $input): array
    {
        $scenarios = [];
        $rawScenarios = $input['scenarios'] ?? null;

        if (! is_array($rawScenarios) || ! array_is_list($rawScenarios) || $rawScenarios === []) {
            $this->fail('scenarios', 'A board needs at least one scenario.');
        } elseif (count($rawScenarios) > self::MAX_SCENARIOS) {
            $this->fail('scenarios', 'A board can hold at most '.self::MAX_SCENARIOS.' scenarios.');
        } else {
            $seen = [];
            foreach ($rawScenarios as $i => $scenario) {
                $clean = $this->scenario($scenario, "scenarios.$i");
                if ($clean !== null) {
                    if (isset($seen[$clean['id']])) {
                        $this->fail("scenarios.$i.id", 'Scenario ids must be unique.');
                    }
                    $seen[$clean['id']] = true;
                    $scenarios[] = $clean;
                }
            }
        }

        $active = $input['activeScenario'] ?? null;
        if (! is_string($active) || ! collect($scenarios)->contains('id', $active)) {
            $active = $scenarios[0]['id'] ?? null;
        }

        return [
            'title' => $this->string($input['title'] ?? null, 'title', 120, required: true),
            'description' => $this->string($input['description'] ?? null, 'description', 2000) ?: null,
            'formation' => $this->string($input['formation'] ?? null, 'formation', 40) ?: null,
            'pitch' => $this->pitch($input['pitch'] ?? []),
            'activeScenario' => $active,
            'scenarios' => $scenarios,
        ];
    }

    private function pitch(mixed $pitch): array
    {
        $defaults = self::defaultPitch();
        if (! is_array($pitch)) {
            $this->fail('pitch', 'Pitch settings are invalid.');

            return $defaults;
        }

        return [
            'view' => $this->enum($pitch['view'] ?? $defaults['view'], 'pitch.view', ['full', 'half']),
            'orientation' => $this->enum($pitch['orientation'] ?? $defaults['orientation'], 'pitch.orientation', ['horizontal', 'vertical']),
            'grid' => (bool) ($pitch['grid'] ?? $defaults['grid']),
            'showNames' => (bool) ($pitch['showNames'] ?? $defaults['showNames']),
            'showNumbers' => (bool) ($pitch['showNumbers'] ?? $defaults['showNumbers']),
            'homeColor' => $this->color($pitch['homeColor'] ?? $defaults['homeColor'], 'pitch.homeColor'),
            'awayColor' => $this->color($pitch['awayColor'] ?? $defaults['awayColor'], 'pitch.awayColor'),
        ];
    }

    private function scenario(mixed $scenario, string $path): ?array
    {
        if (! is_array($scenario)) {
            $this->fail($path, 'Scenario is invalid.');

            return null;
        }

        $id = $scenario['id'] ?? null;
        if (! is_string($id) || ! Str::isUuid($id)) {
            $this->fail("$path.id", 'Scenario id must be a UUID.');

            return null;
        }

        $players = [];
        $playerIds = [];
        foreach ($this->list($scenario['players'] ?? [], "$path.players", self::MAX_PLAYERS) as $i => $player) {
            $clean = $this->player($player, "$path.players.$i");
            if ($clean === null) {
                continue;
            }
            if (isset($playerIds[$clean['id']])) {
                $this->fail("$path.players.$i.id", 'Player ids must be unique.');

                continue;
            }
            $playerIds[$clean['id']] = true;
            $players[] = $clean;
        }

        $rawSteps = $this->list($scenario['steps'] ?? [], "$path.steps", self::MAX_STEPS);
        if ($rawSteps === []) {
            $this->fail("$path.steps", 'A scenario needs at least one step.');
        }

        $steps = [];
        $previous = [];
        foreach ($rawSteps as $i => $step) {
            $clean = $this->step($step, "$path.steps.$i", array_keys($playerIds), $previous);
            if ($clean !== null) {
                $steps[] = $clean;
                $previous = $clean['positions'];
            }
        }

        return [
            'id' => strtolower($id),
            'title' => $this->string($scenario['title'] ?? null, "$path.title", 80, required: true),
            'showBall' => (bool) ($scenario['showBall'] ?? true),
            'players' => $players,
            'drawings' => $this->drawings($scenario['drawings'] ?? [], "$path.drawings"),
            'steps' => $steps,
        ];
    }

    private function player(mixed $player, string $path): ?array
    {
        if (! is_array($player)) {
            $this->fail($path, 'Player is invalid.');

            return null;
        }

        $number = $player['number'] ?? null;
        if ($number !== null && $number !== '') {
            if (! is_numeric($number) || (int) $number != $number || $number < 0 || $number > 99) {
                $this->fail("$path.number", 'Shirt number must be between 0 and 99.');
                $number = null;
            } else {
                $number = (int) $number;
            }
        } else {
            $number = null;
        }

        return [
            'id' => $this->id($player['id'] ?? null, "$path.id"),
            'team' => $this->enum($player['team'] ?? null, "$path.team", self::TEAMS),
            'name' => $this->string($player['name'] ?? '', "$path.name", 40),
            'number' => $number,
            'color' => $this->color($player['color'] ?? null, "$path.color"),
            'role' => $this->string($player['role'] ?? '', "$path.role", 8),
        ];
    }

    /**
     * @param  list<string>  $playerIds
     * @param  array<string, array{x: float, y: float}>  $previous  positions of the previous step, used to fill gaps
     */
    private function step(mixed $step, string $path, array $playerIds, array $previous): ?array
    {
        if (! is_array($step)) {
            $this->fail($path, 'Step is invalid.');

            return null;
        }

        $rawPositions = $step['positions'] ?? [];
        if (! is_array($rawPositions)) {
            $this->fail("$path.positions", 'Positions are invalid.');
            $rawPositions = [];
        }

        // Every player gets a position in every step: unknown ids are dropped and
        // missing ones inherit the previous step (or the centre spot).
        $positions = [];
        foreach ($playerIds as $playerId) {
            if (array_key_exists($playerId, $rawPositions)) {
                $positions[$playerId] = $this->point($rawPositions[$playerId], "$path.positions.$playerId");
            } else {
                $positions[$playerId] = $previous[$playerId] ?? ['x' => 50.0, 'y' => 50.0];
            }
        }

        $duration = $step['duration'] ?? 1200;
        if (! is_numeric($duration) || $duration < 200 || $duration > 10000) {
            $this->fail("$path.duration", 'Step duration must be between 200 and 10000 ms.');
            $duration = 1200;
        }

        $ball = $step['ball'] ?? null;

        return [
            'id' => $this->id($step['id'] ?? null, "$path.id"),
            'name' => $this->string($step['name'] ?? '', "$path.name", 60),
            'duration' => (int) $duration,
            'positions' => $positions,
            'ball' => $ball === null ? null : $this->point($ball, "$path.ball"),
            'drawings' => $this->drawings($step['drawings'] ?? [], "$path.drawings"),
        ];
    }

    private function drawings(mixed $drawings, string $path): array
    {
        $clean = [];
        foreach ($this->list($drawings, $path, self::MAX_DRAWINGS) as $i => $drawing) {
            $item = $this->drawing($drawing, "$path.$i");
            if ($item !== null) {
                $clean[] = $item;
            }
        }

        return $clean;
    }

    private function drawing(mixed $drawing, string $path): ?array
    {
        if (! is_array($drawing)) {
            $this->fail($path, 'Drawing is invalid.');

            return null;
        }

        $type = $this->enum($drawing['type'] ?? null, "$path.type", self::DRAWING_TYPES);
        $points = [];
        foreach ($this->list($drawing['points'] ?? [], "$path.points", self::MAX_POINTS) as $i => $point) {
            $points[] = $this->point($point, "$path.points.$i");
        }

        $minimum = $type === 'polygon' ? 3 : 2;
        if (count($points) < $minimum) {
            $this->fail("$path.points", "This drawing needs at least $minimum points.");
        }

        $width = $drawing['width'] ?? 2;
        if (! is_numeric($width) || $width < 0.5 || $width > 10) {
            $this->fail("$path.width", 'Line width must be between 0.5 and 10.');
            $width = 2;
        }

        $fill = $drawing['fill'] ?? 0;
        if (! is_numeric($fill) || $fill < 0 || $fill > 1) {
            $this->fail("$path.fill", 'Fill opacity must be between 0 and 1.');
            $fill = 0;
        }

        $curve = $drawing['curve'] ?? null;

        return [
            'id' => $this->id($drawing['id'] ?? null, "$path.id"),
            'type' => $type,
            'points' => $points,
            'color' => $this->color($drawing['color'] ?? null, "$path.color"),
            'width' => round((float) $width, 2),
            'dashed' => (bool) ($drawing['dashed'] ?? false),
            'curve' => $curve === null ? null : $this->point($curve, "$path.curve"),
            'fill' => round((float) $fill, 2),
            'label' => $this->string($drawing['label'] ?? '', "$path.label", 40),
        ];
    }

    // ---------------------------------------------------------------------------------
    // Primitive helpers. Each records an error and returns a safe fallback.

    private function list(mixed $value, string $path, int $max): array
    {
        if (! is_array($value) || ! array_is_list($value)) {
            $this->fail($path, 'Must be a list.');

            return [];
        }
        if (count($value) > $max) {
            $this->fail($path, "At most $max items are allowed.");

            return [];
        }

        return $value;
    }

    /**
     * @return array{x: float, y: float}
     */
    private function point(mixed $point, string $path): array
    {
        $x = is_array($point) ? ($point['x'] ?? null) : null;
        $y = is_array($point) ? ($point['y'] ?? null) : null;

        if (! is_numeric($x) || ! is_numeric($y) || $x < 0 || $x > 100 || $y < 0 || $y > 100) {
            $this->fail($path, 'Coordinates must be numbers between 0 and 100.');

            return ['x' => 50.0, 'y' => 50.0];
        }

        return ['x' => round((float) $x, 2), 'y' => round((float) $y, 2)];
    }

    private function string(mixed $value, string $path, int $max, bool $required = false): string
    {
        if ($value === null) {
            $value = '';
        }
        if (! is_string($value) && ! is_int($value)) {
            $this->fail($path, 'Must be text.');

            return '';
        }

        $value = trim((string) $value);
        if ($required && $value === '') {
            $this->fail($path, 'This field is required.');
        }
        if (mb_strlen($value) > $max) {
            $this->fail($path, "Must not exceed $max characters.");

            return mb_substr($value, 0, $max);
        }

        return $value;
    }

    private function id(mixed $value, string $path): string
    {
        if (! is_string($value) || ! preg_match(self::ID_PATTERN, $value)) {
            $this->fail($path, 'Identifier is invalid.');

            return 'invalid';
        }

        return $value;
    }

    private function color(mixed $value, string $path): string
    {
        if (! is_string($value) || ! preg_match(self::COLOR_PATTERN, $value)) {
            $this->fail($path, 'Colour must be a hex value like #1a2b3c.');

            return '#ffffff';
        }

        return strtolower($value);
    }

    /**
     * @param  list<string>  $allowed
     */
    private function enum(mixed $value, string $path, array $allowed): string
    {
        if (! is_string($value) || ! in_array($value, $allowed, true)) {
            $this->fail($path, 'Must be one of: '.implode(', ', $allowed).'.');

            return $allowed[0];
        }

        return $value;
    }

    private function fail(string $path, string $message): void
    {
        $this->errors[$path][] = $message;
    }
}
