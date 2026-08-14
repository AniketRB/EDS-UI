import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';

const contract = YAML.parse(
  fs.readFileSync(new URL('../../../docs/api/edusphere-openapi.yaml', import.meta.url), 'utf8'),
);

test('OpenAPI documents only the mounted controlled Growth lifecycle surfaces', () => {
  const paths = contract.paths;
  for (const path of [
    '/school/growth/cycles',
    '/school/growth/cycles/{cycleId}/open',
    '/school/growth/cycles/{cycleId}/freeze',
    '/school/growth/cycles/{cycleId}/recalculate',
    '/school/growth/cycles/{cycleId}/lock',
    '/school/growth/observation-tags',
    '/school/growth/observations',
    '/school/growth/escalations/{escalationId}/acknowledge',
    '/school/growth/incidents',
    '/school/growth/me/points',
    '/school/growth/me/observations',
    '/school/growth/me',
    '/school/configuration/achievement-categories',
    '/school/configuration/achievement-categories/{categoryId}',
    '/onboarding/schools/{schoolId}/configuration/achievement-categories',
    '/onboarding/schools/{schoolId}/configuration/achievement-categories/{categoryId}',
  ]) {
    assert.ok(paths[path], `missing ${path}`);
  }
  assert.equal(paths['/school/growth/snapshots'], undefined);
  assert.equal(paths['/school/growth/students/{studentId}'], undefined);
  assert.match(
    paths['/school/growth/cycles/{cycleId}/recalculate'].post.description,
    /only score calculation/i,
  );
  assert.match(paths['/school/growth/cycles/{cycleId}/lock'].patch.description, /immutable/i);
});

test('OpenAPI exposes achievement categories in explicit selected-school configuration', () => {
  const collection =
    contract.paths['/onboarding/schools/{schoolId}/configuration/achievement-categories'];
  const resource =
    contract.paths[
      '/onboarding/schools/{schoolId}/configuration/achievement-categories/{categoryId}'
    ];
  assert.match(collection.get.description, /selected school id is explicit/i);
  assert.match(collection.post.description, /school:manage/);
  assert.match(resource.patch.description, /must belong to the selected school/i);
});

test('OpenAPI keeps observation tags fixed and point-free', () => {
  const tag = contract.components.schemas.GrowthObservationTag;
  assert.equal(tag.properties.minPoints, undefined);
  assert.equal(tag.properties.maxPoints, undefined);
  assert.equal(contract.paths['/school/configuration/observation-categories'], undefined);
  assert.match(
    contract.paths['/school/growth/observation-tags'].get.description,
    /server-owned tag/i,
  );
});

test('OpenAPI keeps observation weight server owned and incidents escalation derived', () => {
  const observation = contract.components.schemas.CreateGrowthObservationRequest;
  assert.deepEqual(observation.required, ['studentId', 'tagIds', 'feedback', 'rating']);
  assert.equal(observation.additionalProperties, false);
  assert.equal(observation.properties.type, undefined);
  assert.equal(observation.properties.weight, undefined);
  assert.equal(observation.properties.weighted, undefined);

  const incident = contract.components.schemas.CreateGrowthIncidentRequest;
  assert.deepEqual(incident.required, ['escalationId', 'title', 'description']);
  assert.equal(incident.properties.studentId, undefined);
  assert.equal(incident.properties.cycleId, undefined);
  assert.equal(incident.properties.conductImpact, undefined);
});

test('OpenAPI own-Growth projection has fixed dimensions and no comparison fields', () => {
  const own = contract.components.schemas.OwnGrowthEnvelope;
  const serialized = JSON.stringify(own);
  assert.doesNotMatch(serialized, /peerScores|classRank|classAverage|atRisk|lowPerformer/i);
  const dimension = contract.components.schemas.OwnGrowthDimension;
  assert.deepEqual(dimension.properties.code.enum, ['ACAD', 'ENGG', 'COND', 'PART']);
  assert.deepEqual(dimension.properties.weight.enum, [0.35, 0.3, 0.2, 0.15]);
  assert.match(
    contract.paths['/school/growth/me'].get.description,
    /Tier-1 and Tier-2 concerns are omitted/i,
  );
});

test('OpenAPI exposes a caller-owned source-linked point history without raw identities', () => {
  const pointHistory = contract.components.schemas.OwnPointHistoryEnvelope;
  const serialized = JSON.stringify(pointHistory);
  assert.doesNotMatch(serialized, /studentId|schoolId|actorUserId|sourceId/i);
  assert.match(
    contract.paths['/school/growth/me/points'].get.description,
    /non-zero point events/i,
  );
  assert.equal(contract.components.schemas.OwnPointHistoryItem.properties.points.not.const, 0);
});

test('OpenAPI exposes every own observation without staff or student identifiers', () => {
  const history = contract.components.schemas.OwnObservationHistoryEnvelope;
  const serialized = JSON.stringify(history);
  assert.doesNotMatch(serialized, /studentId|schoolId|teacherUserId|escalation|incident|sourceId/i);
  assert.match(
    contract.paths['/school/growth/me/observations'].get.description,
    /zero-point strengths and non-scoring concerns/i,
  );
  const item = contract.components.schemas.OwnObservationHistoryItem;
  assert.ok(item.required.includes('feedback'));
  assert.ok(item.required.includes('teacher'));
  assert.equal(item.properties.teacher.properties.id, undefined);
});
