<?php

namespace App\Policies;

use App\Models\TacticalBoard;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * Boards are private to their owner. Denials answer 404 instead of 403 so other
 * users cannot even confirm that a board id exists.
 */
class TacticalBoardPolicy
{
    public function view(User $user, TacticalBoard $board): Response
    {
        return $this->owns($user, $board);
    }

    public function update(User $user, TacticalBoard $board): Response
    {
        return $this->owns($user, $board);
    }

    public function delete(User $user, TacticalBoard $board): Response
    {
        return $this->owns($user, $board);
    }

    public function share(User $user, TacticalBoard $board): Response
    {
        return $this->owns($user, $board);
    }

    public function duplicate(User $user, TacticalBoard $board): Response
    {
        return $this->owns($user, $board);
    }

    private function owns(User $user, TacticalBoard $board): Response
    {
        return $user->id === $board->user_id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
