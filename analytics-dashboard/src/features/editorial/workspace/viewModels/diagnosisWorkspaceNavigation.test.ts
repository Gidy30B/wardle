/// <reference types="node" />

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS,
  EDITORIAL_HOME_TARGET,
  buildDiagnosisWorkspaceHeader,
  isPrimaryDiagnosisWorkspaceWorkflow,
} from './diagnosisWorkspaceNavigation.ts';
import { buildWorkflowSearchParams } from './workflowNavigationViewModel.ts';

describe('diagnosisWorkspaceNavigation', () => {
  it('exposes diagnosis workflow labels in the canonical order', () => {
    assert.deepEqual(
      DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS.map((item) => item.label),
      [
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
      ['teaching', 'reasoning', 'content', 'cases', 'publish'],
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

  it('does not expose Overview as primary diagnosis navigation', () => {
    assert.equal(isPrimaryDiagnosisWorkspaceWorkflow('overview'), false);
  });

  it('preserves active workflow selection through existing workflow params', () => {
    const params = buildWorkflowSearchParams(new URLSearchParams(), {
      workflowId: 'content',
      boardId: 'education',
    });

    assert.equal(params.get('workflow'), 'content');
    assert.equal(params.get('board'), 'education');
  });

  it('builds the topbar breadcrumb and diagnosis identity with fallbacks', () => {
    const header = buildDiagnosisWorkspaceHeader({
      diagnosis: {
        displayLabel: '  ',
        canonicalName: 'Developmental Coordination Disorder',
        specialty: 'neurodevelopmentalDisorders',
        category: null,
        bodySystem: 'nervous_system',
      },
      modeLabel: 'Population',
    });

    assert.deepEqual(header.breadcrumb, {
      label: 'Editorial',
      targetUrl: '/editorial',
      currentLabel: 'Developmental Coordination Disorder',
    });
    assert.equal(header.diagnosisName, 'Developmental Coordination Disorder');
    assert.equal(header.context, 'Neurodevelopmental Disorders / Nervous System');
    assert.equal(header.modeLabel, 'Population');
    assert.equal(EDITORIAL_HOME_TARGET, '/editorial');
  });

  it('keeps diagnosis identity out of the sidebar navigation context', () => {
    const sidebarSource = readFileSync(
      new URL('../../../../layout/Sidebar.tsx', import.meta.url),
      'utf8',
    );

    const contextSource = readFileSync(
      new URL('../../../../layout/SidebarNavigationContext.tsx', import.meta.url),
      'utf8',
    );

    assert.doesNotMatch(sidebarSource, /Editorial Home/);
    assert.doesNotMatch(sidebarSource, /navigation\.diagnosisName/);
    assert.doesNotMatch(contextSource, /diagnosisName/);
    assert.doesNotMatch(contextSource, /diagnosisContext/);
  });

  it('keeps the diagnosis breadcrumb out of the main workspace header', () => {
    const headerSource = readFileSync(
      new URL('../WorkspaceHeader.tsx', import.meta.url),
      'utf8',
    );

    assert.doesNotMatch(headerSource, /Diagnosis workspace breadcrumb/);
  });

  it('removes the canonical horizontal workflow selector from the workspace shell', () => {
    const shellSource = readFileSync(
      new URL('../WorkspacePageShell.tsx', import.meta.url),
      'utf8',
    );

    assert.doesNotMatch(shellSource, /WorkspaceWorkflowNav/);
  });
});
