<?php

namespace App\Http\Controllers;

use App\Models\TacticalBoard;
use Illuminate\View\View;

/**
 * Public, read-only access to a board through its share token. No owner details
 * and no internal ids are sent to the visitor.
 */
class SharedBoardController extends Controller
{
    public function show(string $token): View
    {
        abort_unless(strlen($token) === 48 && ctype_alnum($token), 404);

        $board = TacticalBoard::query()
            ->where('share_token', $token)
            ->where('is_public', true)
            ->with('scenarios')
            ->firstOrFail();

        return view('shared.show', [
            'title' => $board->title,
            'description' => $board->description,
            'document' => $board->toDocument(public: true),
        ]);
    }
}
