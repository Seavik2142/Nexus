<?php

use App\Http\Controllers\Api\V1\IssueCommentController;
use App\Http\Controllers\Api\V1\IssueController;
use App\Http\Controllers\Api\V1\IssueLabelController;
use App\Http\Controllers\Api\V1\IssueRelationController;
use App\Http\Controllers\Api\V1\LabelController;
use App\Http\Controllers\Api\V1\SubIssueController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/users', [UserController::class, 'index']);

    Route::get('/labels', [LabelController::class, 'index']);
    Route::post('/labels', [LabelController::class, 'store']);
    Route::delete('/labels/{label}', [LabelController::class, 'destroy']);

    Route::get('/issues', [IssueController::class, 'index']);
    Route::post('/issues', [IssueController::class, 'store']);
    Route::get('/issues/{issue}', [IssueController::class, 'show']);
    Route::patch('/issues/{issue}', [IssueController::class, 'update']);
    Route::delete('/issues/{issue}', [IssueController::class, 'destroy']);

    Route::get('/issues/{issue}/comments', [IssueCommentController::class, 'index']);
    Route::post('/issues/{issue}/comments', [IssueCommentController::class, 'store']);
    Route::patch('/issues/{issue}/comments/{comment}', [IssueCommentController::class, 'update']);
    Route::delete('/issues/{issue}/comments/{comment}', [IssueCommentController::class, 'destroy']);

    Route::put('/issues/{issue}/labels', [IssueLabelController::class, 'sync']);
    Route::post('/issues/{issue}/labels/{label}', [IssueLabelController::class, 'attach']);
    Route::delete('/issues/{issue}/labels/{label}', [IssueLabelController::class, 'detach']);

    Route::get('/issues/{issue}/relations', [IssueRelationController::class, 'index']);
    Route::post('/issues/{issue}/relations', [IssueRelationController::class, 'store']);
    Route::delete('/issues/{issue}/relations/{relation}', [IssueRelationController::class, 'destroy']);

    Route::get('/issues/{issue}/sub-issues', [SubIssueController::class, 'index']);
    Route::post('/issues/{issue}/sub-issues', [SubIssueController::class, 'store']);
    Route::post('/issues/{issue}/sub-issues/attach', [SubIssueController::class, 'attach']);
    Route::delete('/issues/{issue}/sub-issues/{subIssue}', [SubIssueController::class, 'detach']);
});
