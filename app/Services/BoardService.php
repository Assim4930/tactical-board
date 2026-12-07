<?php

namespace App\Services;

use App\Models\TacticalBoard;
use App\Models\TacticalScenario;
use App\Models\User;
use App\Support\BoardDocument;
use App\Support\Formations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BoardService
{
    /**
     * Create a board with one scenario holding the home team in the given formation.
     */
    public function create(User $user, string $title, string $formation = '4-3-3'): TacticalBoard
    {
        $formation = Formations::exists($formation) ? $formation : '4-3-3';
        $pitch = BoardDocument::defaultPitch();

        return DB::transaction(function () use ($user, $title, $formation, $pitch) {
            $board = $user->tacticalBoards()->create([
                'title' => $title,
                'formation' => $formation,
                'pitch_settings' => $pitch,
                'board_data' => ['version' => 1],
            ]);

            $scenario = $board->scenarios()->create([
                'title' => 'Scenario 1',
                'sort_order' => 0,
                'sequence_data' => $this->startingSequence($formation, $pitch['homeColor']),
            ]);

            $board->update(['board_data' => ['version' => 1, 'active_scenario' => $scenario->id]]);

            return $board;
        });
    }

    /**
     * Persist a sanitized editor document. Scenarios are synced by id: existing ones are
     * updated, new ones created and the ones missing from the document removed.
     *
     * @param  array<string, mixed>  $document  output of BoardDocument::sanitize()
     */
    public function save(TacticalBoard $board, array $document): TacticalBoard
    {
        $ids = array_column($document['scenarios'], 'id');

        // A client-supplied scenario id must never hijack another board's scenario.
        $foreign = TacticalScenario::query()
            ->whereIn('id', $ids)
            ->where('tactical_board_id', '!=', $board->id)
            ->exists();

        if ($foreign) {
            throw ValidationException::withMessages(['scenarios' => 'Scenario id conflict, reload the board and try again.']);
        }

        DB::transaction(function () use ($board, $document, $ids) {
            $board->fill([
                'title' => $document['title'],
                'description' => $document['description'],
                'formation' => $document['formation'],
                'pitch_settings' => $document['pitch'],
                'board_data' => ['version' => 1, 'active_scenario' => $document['activeScenario']],
            ]);
            $board->updated_at = now();
            $board->save();

            $existing = $board->scenarios()->get()->keyBy('id');

            foreach ($document['scenarios'] as $order => $scenario) {
                $model = $existing->get($scenario['id']);
                if ($model === null) {
                    $model = new TacticalScenario;
                    $model->id = $scenario['id'];
                    $model->tactical_board_id = $board->id;
                }

                $model->fill([
                    'title' => $scenario['title'],
                    'sort_order' => $order,
                    'sequence_data' => BoardDocument::sequenceData($scenario),
                ])->save();
            }

            $board->scenarios()->whereNotIn('id', $ids)->delete();
        });

        return $board->refresh()->load('scenarios');
    }

    /**
     * Copy a board with all of its scenarios. The copy is private: sharing is never copied.
     */
    public function duplicate(TacticalBoard $board): TacticalBoard
    {
        return DB::transaction(function () use ($board) {
            $copy = $board->replicate(['share_token', 'is_public']);
            $copy->title = Str::limit($board->title.' (copy)', 120, '');
            $copy->is_public = false;
            $copy->share_token = null;
            $copy->save();

            $map = [];
            foreach ($board->scenarios as $scenario) {
                $clone = $scenario->replicate();
                $clone->tactical_board_id = $copy->id;
                $clone->save();
                $map[$scenario->id] = $clone->id;
            }

            $data = $copy->board_data;
            $data['active_scenario'] = $map[$data['active_scenario'] ?? ''] ?? (reset($map) ?: null);
            $copy->board_data = $data;
            $copy->save();

            return $copy;
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function startingSequence(string $formation, string $color): array
    {
        $players = [];
        $positions = [];
        foreach (Formations::presets()[$formation] as $slot) {
            $id = 'p_'.Str::lower(Str::random(10));
            $players[] = [
                'id' => $id,
                'team' => 'home',
                'name' => $slot['role'],
                'number' => $slot['number'],
                'color' => $slot['role'] === 'GK' ? '#b7791f' : $color,
                'role' => $slot['role'],
            ];
            $positions[$id] = ['x' => (float) $slot['x'], 'y' => (float) $slot['y']];
        }

        return [
            'showBall' => true,
            'players' => $players,
            'drawings' => [],
            'steps' => [[
                'id' => 's_'.Str::lower(Str::random(10)),
                'name' => 'Setup',
                'duration' => 1200,
                'positions' => $positions,
                'ball' => ['x' => 50.0, 'y' => 50.0],
                'drawings' => [],
            ]],
        ];
    }
}
