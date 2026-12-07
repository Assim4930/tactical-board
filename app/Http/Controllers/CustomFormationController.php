<?php

namespace App\Http\Controllers;

use App\Models\CustomFormation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomFormationController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:40'],
            'positions' => ['required', 'array', 'min:1', 'max:11'],
            'positions.*.x' => ['required', 'numeric', 'between:0,100'],
            'positions.*.y' => ['required', 'numeric', 'between:0,100'],
            'positions.*.role' => ['nullable', 'string', 'max:8'],
            'positions.*.number' => ['nullable', 'integer', 'between:0,99'],
        ]);

        $positions = array_map(fn (array $slot) => [
            'role' => $slot['role'] ?? '',
            'number' => $slot['number'] ?? null,
            'x' => round((float) $slot['x'], 2),
            'y' => round((float) $slot['y'], 2),
        ], array_values($data['positions']));

        $formation = $request->user()->customFormations()->updateOrCreate(
            ['name' => trim($data['name'])],
            ['positions' => $positions],
        );

        return response()->json(['formation' => $formation], 201);
    }

    public function destroy(Request $request, CustomFormation $formation): JsonResponse
    {
        abort_unless($formation->user_id === $request->user()->id, 404);

        $formation->delete();

        return response()->json(['deleted' => true]);
    }
}
