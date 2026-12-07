<?php

namespace App\Models;

use App\Support\BoardDocument;
use Database\Factories\TacticalBoardFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

#[Fillable(['title', 'description', 'formation', 'pitch_settings', 'board_data'])]
#[Hidden(['share_token', 'user_id'])]
class TacticalBoard extends Model
{
    /** @use HasFactory<TacticalBoardFactory> */
    use HasFactory, HasUlids;

    protected function casts(): array
    {
        return [
            'pitch_settings' => 'array',
            'board_data' => 'array',
            'is_public' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function scenarios(): HasMany
    {
        return $this->hasMany(TacticalScenario::class)->orderBy('sort_order');
    }

    public function isSharedPublicly(): bool
    {
        return $this->is_public && $this->share_token !== null;
    }

    /**
     * Turn on the public read-only link. A fresh token is minted every time sharing
     * is re-enabled, so a link that was revoked stays dead.
     */
    public function enableSharing(): void
    {
        if (! $this->isSharedPublicly()) {
            do {
                $token = Str::random(48);
            } while (static::where('share_token', $token)->exists());

            $this->share_token = $token;
        }

        $this->is_public = true;
        $this->save();
    }

    public function disableSharing(): void
    {
        $this->share_token = null;
        $this->is_public = false;
        $this->save();
    }

    /**
     * The full editor document: board meta data plus every scenario.
     *
     * @return array<string, mixed>
     */
    public function toDocument(bool $public = false): array
    {
        $scenarios = $this->scenarios->map(fn (TacticalScenario $scenario) => [
            'id' => $scenario->id,
            'title' => $scenario->title,
            ...BoardDocument::normalizeSequence($scenario->sequence_data ?? []),
        ])->values()->all();

        $active = $this->board_data['active_scenario'] ?? null;
        if (! collect($scenarios)->contains('id', $active)) {
            $active = $scenarios[0]['id'] ?? null;
        }

        $document = [
            'title' => $this->title,
            'description' => $this->description,
            'formation' => $this->formation,
            'pitch' => array_merge(BoardDocument::defaultPitch(), $this->pitch_settings ?? []),
            'activeScenario' => $active,
            'scenarios' => $scenarios,
        ];

        if (! $public) {
            $document['id'] = $this->id;
            $document['updatedAt'] = $this->updated_at?->toIso8601String();
        }

        return $document;
    }
}
