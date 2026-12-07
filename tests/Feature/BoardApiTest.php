<?php

use App\Models\TacticalBoard;
use App\Models\User;
use App\Services\BoardService;

function boardFor(User $user): TacticalBoard
{
    return app(BoardService::class)->create($user, 'Test board', '4-3-3')->load('scenarios');
}

it('creates a board with a 4-3-3 starting scenario', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post('/boards', ['title' => 'Press', 'formation' => '4-3-3'])->assertRedirect();

    $board = $user->tacticalBoards()->first();
    expect($board->title)->toBe('Press')
        ->and($board->scenarios)->toHaveCount(1)
        ->and($board->scenarios[0]->sequence_data['players'])->toHaveCount(11);
});

it('saves and reloads players, positions and scenarios', function () {
    $user = User::factory()->create();
    $board = boardFor($user);
    $doc = $board->toDocument();
    $playerId = $doc['scenarios'][0]['players'][0]['id'];
    $doc['title'] = 'Renamed';
    $doc['scenarios'][0]['players'][0]['name'] = 'Keeper';
    $doc['scenarios'][0]['steps'][0]['positions'] = (array) $doc['scenarios'][0]['steps'][0]['positions'];
    $doc['scenarios'][0]['steps'][0]['positions'][$playerId] = ['x' => 12.5, 'y' => 40];
    $doc['scenarios'][] = ['id' => (string) Str::uuid(), 'title' => 'Second', 'players' => [], 'drawings' => [],
        'steps' => [['id' => 's_one', 'positions' => [], 'ball' => null, 'drawings' => []]]];

    $this->actingAs($user)->putJson("/boards/{$board->id}", $doc)->assertOk()->assertJsonPath('saved', true);

    $fresh = $board->fresh()->load('scenarios')->toDocument();
    expect($fresh['title'])->toBe('Renamed')
        ->and($fresh['scenarios'])->toHaveCount(2)
        ->and($fresh['scenarios'][0]['players'][0]['name'])->toBe('Keeper')
        ->and((array) $fresh['scenarios'][0]['steps'][0]['positions'])->toMatchArray([$playerId => ['x' => 12.5, 'y' => 40]]);
});

it('renders the dashboard and the editor with the board config', function () {
    $user = User::factory()->create();
    $board = boardFor($user);
    $doc = $board->toDocument();
    $doc['scenarios'][0]['players'][0]['name'] = "O'Neil </script>";
    $doc['scenarios'][0]['steps'][0]['positions'] = (array) $doc['scenarios'][0]['steps'][0]['positions'];
    $this->actingAs($user)->putJson("/boards/{$board->id}", $doc)->assertOk();

    $this->get('/boards')->assertOk()->assertSee('data-preview="', false)->assertDontSee("O'Neil </script>", false);

    $html = $this->get("/boards/{$board->id}")->assertOk()->assertSee('id="editor-config"', false)->getContent();
    preg_match('#<script type="application/json" id="editor-config">(.*?)</script>#s', $html, $m);
    $config = json_decode($m[1], true, flags: JSON_THROW_ON_ERROR);
    expect($config['document']['scenarios'][0]['players'][0]['name'])->toBe("O'Neil </script>")
        ->and($config['urls']['save'])->toEndWith("/boards/{$board->id}");
});

it('rejects invalid board data', function () {
    $user = User::factory()->create();
    $board = boardFor($user);
    $doc = $board->toDocument();
    $doc['scenarios'][0]['players'][0]['color'] = 'javascript:alert(1)';

    $this->actingAs($user)->putJson("/boards/{$board->id}", $doc)
        ->assertUnprocessable()->assertJsonValidationErrors('scenarios.0.players.0.color');
});

it('hides other users boards behind a 404', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $board = boardFor($owner);

    $this->actingAs($intruder)->putJson("/boards/{$board->id}", $board->toDocument())->assertNotFound();
    $this->actingAs($intruder)->delete("/boards/{$board->id}")->assertNotFound();
    $this->actingAs($intruder)->postJson("/boards/{$board->id}/share")->assertNotFound();
    expect($board->fresh())->not->toBeNull();
});

it('requires authentication', function () {
    $board = boardFor(User::factory()->create());
    $this->get('/boards')->assertRedirect('/login');
    $this->putJson("/boards/{$board->id}", [])->assertUnauthorized();
});

it('duplicates and deletes own boards', function () {
    $user = User::factory()->create();
    $board = boardFor($user);

    $this->actingAs($user)->post("/boards/{$board->id}/duplicate")->assertRedirect('/boards');
    expect($user->tacticalBoards()->count())->toBe(2);

    $this->actingAs($user)->delete("/boards/{$board->id}")->assertRedirect('/boards');
    expect(TacticalBoard::find($board->id))->toBeNull();
});

it('shares a board read-only and can revoke the link', function () {
    $user = User::factory()->create();
    $board = boardFor($user);

    $url = $this->actingAs($user)->postJson("/boards/{$board->id}/share")->assertOk()->json('url');
    $token = $board->fresh()->share_token;
    expect(strlen($token))->toBe(48);

    auth()->logout();
    $this->get(parse_url($url, PHP_URL_PATH))->assertOk()->assertDontSee($user->email);

    $this->actingAs($user)->deleteJson("/boards/{$board->id}/share")->assertOk();
    auth()->logout();
    $this->get("/s/{$token}")->assertNotFound();
});
