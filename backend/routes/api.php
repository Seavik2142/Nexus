<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\InboxController;
use App\Http\Controllers\Api\V1\IssueCommentController;
use App\Http\Controllers\Api\V1\IssueController;
use App\Http\Controllers\Api\V1\IssueLabelController;
use App\Http\Controllers\Api\V1\IssueRelationController;
use App\Http\Controllers\Api\V1\LabelController;
use App\Http\Controllers\Api\V1\SubIssueController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Controllers\Api\V1\WorkspaceController;
use App\Http\Controllers\Api\V1\WorkspaceIssueController;
use App\Http\Controllers\Api\V1\WorkspaceMemberController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Authentication (public)
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);

    // Authenticated session & workspace routes
    Route::middleware('auth.session')->group(function (): void {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/refresh', [AuthController::class, 'refresh']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/auth/logout-all', [AuthController::class, 'logoutAll']);
        Route::get('/auth/sessions', [AuthController::class, 'sessions']);
        Route::delete('/auth/sessions/{session}', [AuthController::class, 'revokeSession']);

        Route::get('/inbox', [InboxController::class, 'index']);
        Route::post('/inbox/mark-all-read', [InboxController::class, 'markAllRead']);
        Route::post('/inbox/archive-read', [InboxController::class, 'archiveRead']);
        Route::patch('/inbox/{notification}', [InboxController::class, 'update']);
        Route::delete('/inbox/{notification}', [InboxController::class, 'destroy']);

        Route::get('/workspaces', [WorkspaceController::class, 'index']);
        Route::post('/workspaces', [WorkspaceController::class, 'store']);

        Route::prefix('/workspaces/{workspace}')->group(function (): void {
            Route::middleware('workspace.role:viewer')->group(function (): void {
                Route::get('/', [WorkspaceController::class, 'show']);
                Route::get('/members', [WorkspaceMemberController::class, 'index']);
                Route::delete('/members/{member}', [WorkspaceMemberController::class, 'destroy']);
                Route::get('/issues', [WorkspaceIssueController::class, 'index']);
                Route::get('/issues/{issue}', [WorkspaceIssueController::class, 'show']);
            });

            Route::middleware('workspace.role:member')->group(function (): void {
                Route::post('/issues', [WorkspaceIssueController::class, 'store']);
                Route::patch('/issues/{issue}', [WorkspaceIssueController::class, 'update']);
                Route::delete('/issues/{issue}', [WorkspaceIssueController::class, 'destroy']);
            });

            Route::middleware('workspace.role:admin')->group(function (): void {
                Route::patch('/', [WorkspaceController::class, 'update']);
                Route::post('/members', [WorkspaceMemberController::class, 'store']);
                Route::patch('/members/{member}', [WorkspaceMemberController::class, 'update']);
            });

            Route::middleware('workspace.role:owner')->group(function (): void {
                Route::delete('/', [WorkspaceController::class, 'destroy']);
            });
        });
    });

    // Issue collaboration workspace routes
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
