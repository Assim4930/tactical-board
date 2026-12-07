<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['title', 'sequence_data', 'sort_order'])]
class TacticalScenario extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return [
            'sequence_data' => 'array',
            'sort_order' => 'integer',
        ];
    }

    public function board(): BelongsTo
    {
        return $this->belongsTo(TacticalBoard::class, 'tactical_board_id');
    }
}
