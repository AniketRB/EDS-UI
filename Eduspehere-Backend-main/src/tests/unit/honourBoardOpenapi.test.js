import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';

const contract = YAML.parse(
  fs.readFileSync(new URL('../../../docs/api/edusphere-openapi.yaml', import.meta.url), 'utf8'),
);

test('OpenAPI exposes only administrator Honour Board operations', () => {
  const paths = contract.paths;
  assert.ok(paths['/school/honour-board'].get);
  assert.ok(paths['/school/honour-board/houses/{houseId}/points'].post);
  assert.ok(paths['/school/honour-board/leaders/{studentId}/feature'].post);
  assert.equal(paths['/school/honour-board'].post, undefined);
  assert.equal(paths['/school/honour-board'].delete, undefined);
  assert.equal(paths['/school/honour-board/students/{studentId}'], undefined);
  assert.match(paths['/school/honour-board'].get.description, /administrator response/i);
});

test('House point contract is strict, culture-only, and retry protected', () => {
  const path = contract.paths['/school/honour-board/houses/{houseId}/points'].post;
  assert.equal(
    path.parameters.some(({ $ref }) => $ref === '#/components/parameters/IdempotencyKey'),
    true,
  );
  const request = contract.components.schemas.AddHousePointsRequest;
  assert.equal(request.additionalProperties, false);
  assert.deepEqual(request.required, ['points', 'reason']);
  assert.equal(request.properties.schoolId, undefined);
  assert.equal(request.properties.studentId, undefined);
  assert.equal(request.properties.growthScore, undefined);
  assert.equal(
    contract.components.schemas.HonourBoardEnvelope.allOf[1].properties.data.properties.growthImpact
      .const,
    'NONE',
  );
  assert.match(path.description, /never creates an ActivityEvent or changes Growth/i);
});

test('Growth recognition contract owns public copy and preserves Wall gates', () => {
  const path = contract.paths['/school/honour-board/leaders/{studentId}/feature'].post;
  assert.equal(
    path.parameters.some(({ $ref }) => $ref === '#/components/parameters/IdempotencyKey'),
    true,
  );
  assert.match(path.description, /No leader is auto-published/i);
  assert.match(path.description, /active consent/i);
  assert.match(path.description, /omits score and rank/i);
  const request = contract.components.schemas.FeatureGrowthLeaderRequest;
  assert.equal(request.additionalProperties, false);
  assert.deepEqual(request.required, ['cycleId']);
  assert.equal(request.properties.title, undefined);
  assert.equal(request.properties.score, undefined);
  assert.equal(request.properties.rank, undefined);
});

test('achievement approval documents one idempotent culture award without another Growth input', () => {
  const description =
    contract.paths['/school/achievements/{achievementId}/review'].patch.description;
  assert.match(description, /fixed, idempotent culture-only House award/i);
  assert.match(description, /no additional ActivityEvent or Growth input/i);
});
