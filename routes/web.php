<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\BoardController;
use App\Http\Controllers\BoardShareController;
use App\Http\Controllers\CustomFormationController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SharedBoardController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return auth()->check() ? redirect()->route('boards.index') : view('welcome');
})->name('home');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthenticatedSessionController::class, 'create'])->name('login');
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])->middleware('throttle:login');
    Route::get('/register', [RegisteredUserController::class, 'create'])->name('register');
    Route::post('/register', [RegisteredUserController::class, 'store'])->middleware('throttle:register');
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->middleware('throttle:password')->name('profile.password');

    Route::get('/boards', [BoardController::class, 'index'])->name('boards.index');
    Route::post('/boards', [BoardController::class, 'store'])->middleware('throttle:board-create')->name('boards.store');
    Route::get('/boards/{board}', [BoardController::class, 'show'])->name('boards.show');
    Route::put('/boards/{board}', [BoardController::class, 'update'])->middleware('throttle:board-save')->name('boards.update');
    Route::delete('/boards/{board}', [BoardController::class, 'destroy'])->name('boards.destroy');
    Route::post('/boards/{board}/duplicate', [BoardController::class, 'duplicate'])->middleware('throttle:board-create')->name('boards.duplicate');

    Route::post('/boards/{board}/share', [BoardShareController::class, 'store'])->middleware('throttle:board-share')->name('boards.share');
    Route::delete('/boards/{board}/share', [BoardShareController::class, 'destroy'])->middleware('throttle:board-share')->name('boards.unshare');

    Route::post('/formations', [CustomFormationController::class, 'store'])->middleware('throttle:board-save')->name('formations.store');
    Route::delete('/formations/{formation}', [CustomFormationController::class, 'destroy'])->name('formations.destroy');
});

Route::get('/s/{token}', [SharedBoardController::class, 'show'])
    ->middleware('throttle:shared-view')
    ->name('shared.show');
