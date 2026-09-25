/// <reference types="node" />

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS,
  isPrimaryDiagnosisWorkspaceWorkflow,
} from './diagnosisWorkspaceNavigation.ts';
import { buildWorkflowSearchParams } from './workflowNavigationViewModel.ts';

describe('diagnosisWorkspaceNavigation', () => {
  it('exposes diagnosis-context labels in the canonical order', () => {
    assert.deepEqual(
      DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS.map((item) => item.label),
      [
        'Overview',
        'Teaching Plan',
        'Diagnostic Reasoning',
        'Education',
        'Clinical Cases',
        'Publish',
      ],
    );
  });

  it('maps diagnosis-context labels to existing workflow ids', () => {
    assert.deepEqual(
      DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS.map((item) => item.workflowId),
      ['overview', 'teaching', 'reasoning', 'content', 'cases', 'publish'],
    );
  });

  it('does not expose Review Queue as primary diagnosis navigation', () => {
    assert.equal(isPrimaryDiagnosisWorkspaceWorkflow('reviewQueue'), false);
    assert.equal(
      DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS.some(
        (item) => String(item.workflowId) === 'reviewQueue',
      ),
      false,
    );
  });

  it('preserves active workflow selection through existing workflow params', () => {
    const params = buildWorkflowSearchParams(new URLSearchParams(), {
      workflowId: 'content',
      boardId: 'education',
    });

    assert.equal(params.get('workflow'), 'content');
    assert.equal(params.get('board'), 'education');
  });

  it('keeps return-to-home in the sidebar diagnosis context', () => {
    const sidebarSource = readFileSync(
      new URL('../../../../layout/Sidebar.tsx', import.meta.url),
      'utf8',
    );

    assert.match(sidebarSource, /to="\/editorial"/);
    assert.match(sidebarSource, /Editorial Home/);
  });

  it('removes the canonical horizontal workflow selector from the workspace shell', () => {
    const shellSource = readFileSync(
      new URL('../WorkspacePageShell.tsx', import.meta.url),
      'utf8',
    );

    assert.doesNotMatch(shellSource, /WorkspaceWorkflowNav/);
  });
});
