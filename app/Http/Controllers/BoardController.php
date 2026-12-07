<?php

namespace App\Http\Controllers;

use App\Models\TacticalBoard;
use App\Services\BoardService;
use App\Support\BoardDocument;
use App\Support\Formations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class BoardController extends Controller
{
    /** Largest accepted save payload, in bytes. */
    public const MAX_PAYLOAD = 2 * 1024 * 1024;

    public function __construct(private readonly BoardService $boards) {}

    public function index(Request $request): View
    {
        $boards = $request->user()->tacticalBoards()
            ->with('scenarios')
            ->latest('updated_at')
            ->get();

        return view('boards.index', [
            'boards' => $boards,
            'previews' => $boards->mapWithKeys(fn (TacticalBoard $board) => [$board->id => $this->preview($board)]),
            'formations' => array_keys(Formations::presets()),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:120'],
            'formation' => ['nullable', 'string', Rule::in(array_keys(Formations::presets()))],
        ]);

        $board = $this->boards->create(
            $request->user(),
            trim($data['title'] ?? '') ?: 'Untitled board',
            $data['formation'] ?? '4-3-3',
        );

        return redirect()->route('boards.show', $board);
    }

    public function show(Request $request, TacticalBoard $board): View
    {
        Gate::authorize('view', $board);

        $board->load('scenarios');

        return view('boards.editor', [
            'board' => $board,
            'document' => $board->toDocument(),
            'customFormations' => $request->user()->customFormations()->orderBy('name')->get(),
            'share' => [
                'enabled' => $board->isSharedPublicly(),
                'url' => $board->isSharedPublicly() ? route('shared.show', $board->share_token) : null,
            ],
        ]);
    }

    public function update(Request $request, TacticalBoard $board): JsonResponse
    {
        Gate::authorize('update', $board);

        if (strlen($request->getContent()) > self::MAX_PAYLOAD) {
            abort(413, 'Board is too large to save.');
        }

        $document = BoardDocument::sanitize($request->json()->all());
        $board = $this->boards->save($board, $document);

        return response()->json([
            'saved' => true,
            'updatedAt' => $board->updated_at->toIso8601String(),
            'document' => $board->toDocument(),
        ]);
    }

    public function duplicate(TacticalBoard $board): RedirectResponse
    {
        Gate::authorize('duplicate', $board);

        $copy = $this->boards->duplicate($board->load('scenarios'));

        return redirect()->route('boards.index')->with('status', "Duplicated as \"{$copy->title}\".");
    }

    public function destroy(TacticalBoard $board): RedirectResponse
    {
        Gate::authorize('delete', $board);

        $title = $board->title;
        $board->delete();

        return redirect()->route('boards.index')->with('status', "Deleted \"{$title}\".");
    }

    /**
     * Minimal data for the dashboard thumbnail: first step of the active scenario.
     *
     * @return array<string, mixed>
     */
    private function preview(TacticalBoard $board): array
    {
        $document = $board->toDocument(public: true);
        $scenario = collect($document['scenarios'])->firstWhere('id', $document['activeScenario']) ?? [];

        return [
            'pitch' => $document['pitch'],
            'scenario' => $scenario,
            'scenarioCount' => count($document['scenarios']),
            'stepCount' => count($scenario['steps'] ?? []),
        ];
    }
}
