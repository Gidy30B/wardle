import { expect, type APIRequestContext, type Page, test } from '@playwright/test';

import { getLocalQaDiagnoses, type LocalQaDiagnosis } from './local-qa-api';
import { buildEditorialWorkflowViewModel } from '../src/features/editorial/workspace/viewModels/editorialWorkflowViewModel.ts';
import type { DiagnosisEditorialWorkspace } from '../src/api/admin.ts';

const apiUrl = (process.env.QA_API_URL ?? 'http://127.0.0.1:3000/api').replace(
  /\/$/,
  '',
);
const qaToken = process.env.VITE_LOCAL_QA_AUTH_TOKEN;

test.skip(
  process.env.VITE_LOCAL_QA_AUTH_ENABLED !== 'true' || !qaToken,
  'Set VITE_LOCAL_QA_AUTH_ENABLED=true and VITE_LOCAL_QA_AUTH_TOKEN before running local QA tests.',
);

test('creates a Registry candidate from the normal POPULATION Teaching Plan path', async ({
  page,
  request,
}) => {
  const fixture = await findPopulationMimicFixture(request);

  let creationRequestBody: Record<string, unknown> | null = null;
  let creationRequestCount = 0;
  await page.route('**/create-registry-candidate', async (route) => {
    creationRequestCount += 1;
    creationRequestBody = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ id: 'registry-candidate-test' }),
    });
  });

  await page.goto(`/editorial/diagnoses/${fixture.diagnosis.id}?workflow=teaching`);
  await expect(page).toHaveURL(/workflow=teaching/);
  expect(page.url()).not.toContain('packetType=editorialBriefCandidate');
  await expect(page.getByTestId('workspace-workflow-teaching')).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByText('Diagnostic Mimics', { exact: true })).toBeVisible();
  await expect(
    page.getByText(
      'Identity resolution identifies the diagnosis; clinical relationship review remains part of Learning Priorities.',
    ),
  ).toBeVisible();
  await expect(page.getByText('UNRESOLVED', { exact: true })).toBeVisible();
  await expect(
    page.locator('details').filter({ hasText: 'Additional Clinical Detail' }),
  ).not.toHaveAttribute('open');
  await expect(page.getByText(/High-value findings/)).toHaveCount(1);

  await page
    .locator('article')
    .filter({ hasText: 'UNRESOLVED' })
    .getByRole('button', { name: 'Resolve identity' })
    .first()
    .click();
  await page.getByRole('button', { name: 'Propose new Registry diagnosis' }).click();

  await expect(page.getByLabel('Proposed canonical diagnosis')).toBeVisible();
  await expect(page.getByLabel('Display label')).toBeVisible();
  await expect(page.getByLabel('Aliases')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create Registry candidate' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to Registry search' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();

  await page.getByLabel('Proposed canonical diagnosis').fill('Population QA Mimic');
  await page.getByLabel('Display label').fill('Population QA Mimic');
  await page.getByLabel('Aliases').fill('PQM, population mimic');
  await page.getByRole('button', { name: 'Create Registry candidate' }).click();

  await expect.poll(() => creationRequestCount).toBe(1);
  expect(creationRequestBody).toEqual({
    proposedCanonicalName: 'Population QA Mimic',
    proposedDisplayLabel: 'Population QA Mimic',
    proposedAliases: ['PQM', 'population mimic'],
  });
});

type PopulationMimicFixture = {
  diagnosis: LocalQaDiagnosis;
};

async function findPopulationMimicFixture(
  request: APIRequestContext,
): Promise<PopulationMimicFixture> {
  const diagnoses = await getLocalQaDiagnoses(request, apiUrl, qaToken ?? '');

  for (const diagnosis of diagnoses) {
    const workspace = await getWorkspace(request, diagnosis.id);
    const workflow = buildEditorialWorkflowViewModel(workspace).teaching;
    const selectedCandidate = workflow.editorialBrief.candidates.find(
      (candidate) => candidate.id === workflow.editorialBrief.defaultCandidateId,
    );

    if (
      workflow.presentation.mode === 'POPULATION' &&
      selectedCandidate?.proposal.importantMimics.some(
        (mimic) =>
          mimic.presentationState === 'UNRESOLVED' && mimic.canResolveIdentity,
      )
    ) {
      return { diagnosis };
    }
  }

  throw new Error(
    'No local QA diagnosis has a POPULATION Teaching Plan with a resolvable mimic.',
  );
}

async function getWorkspace(
  request: APIRequestContext,
  diagnosisRegistryId: string,
): Promise<DiagnosisEditorialWorkspace> {
  const response = await request.get(
    `${apiUrl}/admin/diagnosis-workspace/${diagnosisRegistryId}/full`,
    { headers: { 'x-wardle-local-qa-token': qaToken ?? '' } },
  );
  expect(response.ok(), `Workspace request should succeed for ${diagnosisRegistryId}`).toBeTruthy();
  return (await response.json()) as DiagnosisEditorialWorkspace;
}
