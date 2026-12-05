# Verification report

- Node.js runtime: v22.16.0.
- Dependency-free core test suite: 28 passed, 0 failed.
- JavaScript syntax checks: 33 files passed.
- JSON parsing: all JSON files parsed successfully.
- Express/Jest/Supertest integration tests: authored, not executed successfully (dependencies unavailable). The npm registry probe returned EAI_AGAIN; npm run test returned MODULE_NOT_FOUND for Jest.
- ESLint, coverage, Postman live run and real SMTP delivery: not verified.
- package-lock.json: not generated because packages could not be installed. Generate it with npm install, then commit it before submission.
- No starter repository or official test fixtures were supplied.
- No GitHub repository was created or modified.

## Core test output

```text

> virtual-event-management-api@1.0.0 test:core
> node --test tests/core.node.js

TAP version 13
# Subtest: valid local event time converts to UTC
ok 1 - valid local event time converts to UTC
  ---
  duration_ms: 16.894722
  type: 'test'
  ...
# Subtest: invalid calendar date rejected
ok 2 - invalid calendar date rejected
  ---
  duration_ms: 0.510921
  type: 'test'
  ...
# Subtest: invalid wall clock rejected
ok 3 - invalid wall clock rejected
  ---
  duration_ms: 0.13928
  type: 'test'
  ...
# Subtest: invalid zone rejected
ok 4 - invalid zone rejected
  ---
  duration_ms: 0.306372
  type: 'test'
  ...
# Subtest: DST nonexistent time rejected
ok 5 - DST nonexistent time rejected
  ---
  duration_ms: 0.321925
  type: 'test'
  ...
# Subtest: DST ambiguous time uses earlier instant
ok 6 - DST ambiguous time uses earlier instant
  ---
  duration_ms: 0.242996
  type: 'test'
  ...
# Subtest: create and retrieve event
ok 7 - create and retrieve event
  ---
  duration_ms: 1.319649
  type: 'test'
  ...
# Subtest: attendee cannot create
ok 8 - attendee cannot create
  ---
  duration_ms: 0.276677
  type: 'test'
  ...
# Subtest: past event rejected
ok 9 - past event rejected
  ---
  duration_ms: 0.591803
  type: 'test'
  ...
# Subtest: partial update preserves other fields
ok 10 - partial update preserves other fields
  ---
  duration_ms: 0.600455
  type: 'test'
  ...
# Subtest: rescheduling recalculates UTC time
ok 11 - rescheduling recalculates UTC time
  ---
  duration_ms: 0.51096
  type: 'test'
  ...
# Subtest: non-owner cannot update or delete
ok 12 - non-owner cannot update or delete
  ---
  duration_ms: 0.350379
  type: 'test'
  ...
# Subtest: unknown event rejected
ok 13 - unknown event rejected
  ---
  duration_ms: 0.358831
  type: 'test'
  ...
# Subtest: search and pagination use all records
ok 14 - search and pagination use all records
  ---
  duration_ms: 2.622463
  type: 'test'
  ...
# Subtest: date, upcoming and sorting work
ok 15 - date, upcoming and sorting work
  ---
  duration_ms: 0.652895
  type: 'test'
  ...
# Subtest: registration stores a user reference and hides participant data
ok 16 - registration stores a user reference and hides participant data
  ---
  duration_ms: 1.759072
  type: 'test'
  ...
# Subtest: duplicate registration rejected
ok 17 - duplicate registration rejected
  ---
  duration_ms: 0.368015
  type: 'test'
  ...
# Subtest: organizer cannot register
ok 18 - organizer cannot register
  ---
  duration_ms: 0.23881
  type: 'test'
  ...
# Subtest: past event cannot be registered
ok 19 - past event cannot be registered
  ---
  duration_ms: 0.312982
  type: 'test'
  ...
# Subtest: owner participant list omits hash
ok 20 - owner participant list omits hash
  ---
  duration_ms: 0.541977
  type: 'test'
  ...
# Subtest: registration cancellation limited to attendee identity
ok 21 - registration cancellation limited to attendee identity
  ---
  duration_ms: 0.559703
  type: 'test'
  ...
# Subtest: event deletion removes associated registration
ok 22 - event deletion removes associated registration
  ---
  duration_ms: 0.462698
  type: 'test'
  ...
# Subtest: owned event listings isolate owners
ok 23 - owned event listings isolate owners
  ---
  duration_ms: 0.407805
  type: 'test'
  ...
# Subtest: store instances isolated
ok 24 - store instances isolated
  ---
  duration_ms: 0.256396
  type: 'test'
  ...
# Subtest: user response redacts password hash
ok 25 - user response redacts password hash
  ---
  duration_ms: 0.138158
  type: 'test'
  ...
# Subtest: email includes attendee and event details
ok 26 - email includes attendee and event details
  ---
  duration_ms: 0.475827
  type: 'test'
  ...
# Subtest: preview never claims delivery
ok 27 - preview never claims delivery
  ---
  duration_ms: 0.270007
  type: 'test'
  ...
# Subtest: mail rejection propagates
ok 28 - mail rejection propagates
  ---
  duration_ms: 0.374655
  type: 'test'
  ...
1..28
# tests 28
# suites 0
# pass 28
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 123.386123
```
