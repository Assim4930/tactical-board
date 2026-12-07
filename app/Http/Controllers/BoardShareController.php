<?php

namespace App\Http\Controllers;

use App\Models\TacticalBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class BoardShareController extends Controller
{
    public function store(TacticalBoard $board): JsonResponse
    {
        Gate::authorize('share', $board);

        $board->enableSharing();

        return response()->json([
            'enabled' => true,
            'url' => route('shared.show', $board->share_token),
        ]);
    }

    public function destroy(TacticalBoard $board): JsonResponse
    {
        Gate::authorize('share', $board);

        $board->disableSharing();

        return response()->json(['enabled' => false, 'url' => null]);
    }
}
