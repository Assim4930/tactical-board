<?php

use App\Models\CustomFormation;
use App\Models\TacticalBoard;
use App\Models\User;
use App\Services\BoardService;
use Illuminate\Support\Str;

/*
 * Security regression tests (OWASP A01 access control, A07 authentication, A02 headers).
 * Each test plays an attacker against another user's data and expects to be stopped.
 */

function ownedBoard(User $user): TacticalBoard
{
    return app(BoardService::class)->create($user, 'Private plan', '4-3-3')->load('scenarios');
}

it('stops another user from reading, saving, sharing, copying or deleting a board', function () {
    $owner = User::factory()->create();
    $attacker = User::factory()->create();
    $board = ownedBoard($owner);
    $doc = $board->toDocument();

    $this->actingAs($attacker);
    $this->get("/boards/{$board->id}")->assertNotFound();
    $this->putJson("/boards/{$board->id}", $doc)->assertNotFound();
    $this->postJson("/boards/{$board->id}/share")->assertNotFound();
    $this->deleteJson("/boards/{$board->id}/share")->assertNotFound();
    $this->post("/boards/{$board->id}/duplicate")->assertNotFound();
    $this->delete("/boards/{$board->id}")->assertNotFound();

    expect(TacticalBoard::find($board->id))->not->toBeNull()
        ->and($board->fresh()->is_public)->toBeFalse()
        ->and($attacker->tacticalBoards()->count())->toBe(0);
});

it('rejects a save that tries to take over another board\'s scenario', function () {
    $victim = User::factory()->create();
    $attacker = User::factory()->create();
    $victimBoard = ownedBoard($victim);
    $attackerBoard = ownedBoard($attacker);

    $doc = $attackerBoard->toDocument();
    $doc['scenarios'][0]['id'] = $victimBoard->scenarios[0]->id;
    $doc['activeScenario'] = $victimBoard->scenarios[0]->id;

    $this->actingAs($attacker)->putJson("/boards/{$attackerBoard->id}", $doc)->assertUnprocessable();

    expect($victimBoard->scenarios[0]->fresh()->tactical_board_id)->toBe($victimBoard->id);
});

it('ignores owner and sharing fields smuggled into a save', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $board = ownedBoard($owner);
    $doc = $board->toDocument() + ['user_id' => $other->id, 'is_public' => true, 'share_token' => Str::random(48)];

    $this->actingAs($owner)->putJson("/boards/{$board->id}", $doc)->assertOk();

    $fresh = $board->fresh();
    expect($fresh->user_id)->toBe($owner->id)
        ->and($fresh->is_public)->toBeFalse()
        ->and($fresh->share_token)->toBeNull();
});

it('stops another user from deleting a saved formation', function () {
    $owner = User::factory()->create();
    $attacker = User::factory()->create();
    $formation = $owner->customFormations()->create(['name' => 'Mine', 'positions' => [['role' => 'GK', 'number' => 1, 'x' => 5, 'y' => 50]]]);

    $this->actingAs($attacker)->deleteJson("/formations/{$formation->id}")->assertNotFound();

    expect(CustomFormation::find($formation->id))->not->toBeNull();
});

it('serves shared boards only through a live token and never leaks the owner', function () {
    $owner = User::factory()->create(['email' => 'owner-secret@example.test']);
    $board = ownedBoard($owner);
    $board->enableSharing();
    $token = $board->share_token;

    $this->get("/s/{$token}")->assertOk()->assertDontSee('owner-secret@example.test')->assertDontSee('user_id')->assertDontSee('"id":'.$owner->id, false);
    $this->get('/s/'.Str::random(48))->assertNotFound();
    $this->get('/s/short')->assertNotFound();

    $board->disableSharing();
    $this->get("/s/{$token}")->assertNotFound();
});

it('escapes board text everywhere it is shown', function () {
    $user = User::factory()->create();
    $board = ownedBoard($user);
    $board->update(['title' => '<script>alert(1)</script>']);

    $this->actingAs($user)->get('/boards')->assertOk()->assertDontSee('<script>alert(1)</script>', false);
    $this->actingAs($user)->get("/boards/{$board->id}")->assertOk()->assertDontSee('<script>alert(1)</script>', false);
});

it('locks an account after repeated wrong passwords', function () {
    $user = User::factory()->create();

    foreach (range(1, 5) as $attempt) {
        $this->post('/login', ['email' => $user->email, 'password' => 'wrong-password'])->assertSessionHasErrors('email');
    }

    $this->post('/login', ['email' => $user->email, 'password' => 'password'])->assertSessionHasErrors('email');
    $this->assertGuest();
});

it('limits login attempts from one address across many accounts', function () {
    foreach (range(1, 20) as $i) {
        $this->post('/login', ['email' => "user{$i}@example.test", 'password' => 'guess'])->assertStatus(302);
    }

    $this->post('/login', ['email' => 'another@example.test', 'password' => 'guess'])->assertTooManyRequests();
});

it('limits guesses at the current password when changing it', function () {
    $user = User::factory()->create();
    $guess = ['current_password' => 'guess', 'password' => 'new-password-1', 'password_confirmation' => 'new-password-1'];

    foreach (range(1, 6) as $attempt) {
        $this->actingAs($user)->put('/profile/password', $guess)->assertStatus(302);
    }

    $this->actingAs($user)->put('/profile/password', $guess)->assertTooManyRequests();
});

it('sends security headers on every page', function () {
    $this->get('/login')
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Permissions-Policy');
});
